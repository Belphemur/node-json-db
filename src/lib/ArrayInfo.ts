import { DataError } from '#/lib/Errors.js'
import { KeyValue } from '#/lib/Utils.js'

export const arrayRegex = () =>
  /^([\u0080-\uFFFF.0-9a-zA-Z_$%-][\u0080-\uFFFF0-9a-zA-Z_$%.%-]*)\[((?!(\]|\[)).*|)\]$/gm

const regexCache = new Map<string, ArrayInfo>()

export class ArrayInfo {
  readonly property: string
  readonly index: number = 0
  readonly append: boolean = false
  readonly indicies = [] as any[]

  constructor(property: string, indicies: any[]) {
    this.property = property
    const index = indicies[0] ?? 0
    this.append = index === '' || indicies[indicies.length - 1] === ''
    this.indicies = indicies
    if (isInt(index)) {
      this.index = parseInt(index)
    } else if (!this.append) {
      throw new DataError('Only numerical values accepted for array index', 200)
    }
  }

  /**
   * Check if the property want to access an Array
   * @param property
   */
  public static processArray(property?: string): ArrayInfo | null {
    if (typeof property === 'undefined') {
      return null
    }

    const cached = regexCache.get(property)
    if (cached) {
      return cached
    }

    const arrayIndexRegex = arrayRegex()
    const match = arrayIndexRegex.exec(property.trim())
    if (match != null) {
      const propertyName = match[1]
      // reset the match[2] to the full array index.
      const nestedArrayMatches = '[' + match[2].toString() + ']'
      const nestedArrayIndicies = getArrayIndicies(nestedArrayMatches)
      validateArrayIndicies(nestedArrayIndicies)
      const arrayInfo = new ArrayInfo(propertyName, nestedArrayIndicies)
      regexCache.set(property, arrayInfo)
      return arrayInfo
    }

    return null
  }

  /**
   * Get the index for the array
   * @param data
   * @param avoidProperty
   */
  public getIndex(data: KeyValue, avoidProperty?: boolean): number {
    if (this.append) {
      return -1
    }

    const index = this.index
    if (index == -1) {
      const dataIterable = avoidProperty ? data : data[this.property]

      if (dataIterable.length === 0) {
        return 0
      }
      return dataIterable.length - 1
    }
    return index
  }

  /**
   * Get the Data
   * @param data
   */
  public getData(data: KeyValue): any {
    if (this.append) {
      throw new DataError("Can't get data when appending", 100)
    }
    const { index, dataForProperty } =
      this.getArrayDataAndIndexFromProperty(data)
    return dataForProperty[index]
  }

  /**
   * Set the data for the array
   * @param data
   * @param value
   */
  public setData(data: KeyValue, value: any): void {
    // data[this.property], not data: data can be an array itself (/list/users[1])
    const { index, dataForProperty } = this.getOrCreateInnerArray(data[this.property])
    if (index === -1) {
      dataForProperty.push(value)
    } else {
      dataForProperty[index] = value
    }
  }

  /**
   * Get the item to push into, for an array in the middle of the path (/users[0][]/name).
   * A missing item is created as an empty object, a missing inner array as an empty array.
   * @param data the array for this property
   */
  public getOrCreateItem(data: KeyValue): any {
    const { index, dataForProperty } = this.getOrCreateInnerArray(data)
    if (index === -1) {
      dataForProperty.push({})
      return dataForProperty[dataForProperty.length - 1]
    }
    if (!Object.prototype.hasOwnProperty.call(dataForProperty, index)) {
      dataForProperty[index] = {}
    }
    return dataForProperty[index]
  }

  /**
   * Get the innermost array and the index in it, -1 to add a new item.
   * Missing inner arrays are created.
   * @param data the array for this property
   */
  private getOrCreateInnerArray(data: KeyValue): any {
    let array: any = data
    for (const raw of this.indicies.slice(0, -1)) {
      let index = +raw
      if (index === -1) {
        if (!Array.isArray(array)) {
          throw this.notAnArrayError()
        }
        index = Math.max(array.length - 1, 0)
      }
      // A hole in an array is saved as null
      if (array[index] === undefined || array[index] === null) {
        array[index] = []
      }
      array = array[index]
      if (typeof array !== 'object') {
        throw this.notAnArrayError()
      }
    }
    const index = this.append ? -1 : +(this.indicies[this.indicies.length - 1] ?? 0)
    if (index === -1 && !Array.isArray(array)) {
      throw this.notAnArrayError()
    }
    // On an empty array, the last item (-1) is a new item
    return { index: index === -1 && !this.append ? array.length - 1 : index, dataForProperty: array }
  }

  private notAnArrayError(): DataError {
    const indicies = this.indicies.slice(0, -1).map((index) => `[${index}]`).join('')
    return new DataError(`${this.property}${indicies} is not an array.`, 11)
  }

  /**
   * Delete the index from the array
   * @param data
   */
  public delete(data: KeyValue): void {
    if (this.append) {
      throw new DataError("Can't delete an appended data", 10)
    }
    const { index, dataForProperty } =
      this.getArrayDataAndIndexFromProperty(data)
    dataForProperty.splice(index, 1)
  }

  /**
   * Check if the ArrayInfo is valid for the given data
   * @param data
   */
  public isValid(data: KeyValue): boolean {
    // A missing inner array means the index doesn't exist (and would throw a TypeError below)
    if (!this.hasInnerArrays(data)) {
      return false
    }
    const { index, dataForProperty } =
      this.getArrayDataAndIndexFromProperty(data)
    return Object.prototype.hasOwnProperty.call(dataForProperty, index)
  }

  /**
   * Check that the inner arrays of a nested index (all but the last index) exist,
   * so getData() can't fail with a TypeError on a missing inner array.
   * @param data the array for this property
   */
  public hasInnerArrays(data: KeyValue): boolean {
    let tempData: any = data instanceof Array ? data : data[this.property] ?? data
    for (const raw of this.indicies.slice(0, -1)) {
      let index = +raw
      if (index === -1) {
        index = tempData.length - 1
      }
      tempData = tempData[index]
      if (tempData === null || typeof tempData !== 'object') {
        return false
      }
    }
    return true
  }

  private getArrayDataAndIndexFromProperty(data: KeyValue): any {
    let indexToPull = 0
    let tempData = data instanceof Array ? data : data[this.property] ?? data
    if (this.indicies.length > 0) {
      indexToPull = +this.indicies[this.indicies.length - 1]
      for (let i = 0; i < this.indicies.length - 1; i++) {
        let index = +this.indicies[i]
        if (index === -1) {
          index = tempData.length - 1
        }
        tempData = tempData[index]
      }
      if (indexToPull === -1) {
        indexToPull = tempData.length - 1
      }
    }
    return { index: indexToPull, dataForProperty: tempData }
  }

  public isMultiDimensional() {
    return this.indicies.length > 1
  }
}

export function isInt(value: any) {
  return (
    !isNaN(value) &&
    Number.isInteger(Number(value)) &&
    !isNaN(parseInt(value, 10))
  )
}

export function validateArrayIndicies(arrayIndicies: string[]) {
  const appendIndicies = arrayIndicies.filter((x) => x === '')
  if (appendIndicies.length > 1) {
    throw Error('Only one append index is supported for nested arrays')
  } else if (
    appendIndicies.length === 1 &&
    arrayIndicies[arrayIndicies.length - 1] !== ''
  ) {
    throw Error('Append index must be at the end of the nested array')
  }
}

export function validateArrayIndex(index: string) {
  // Append index
  if (index.length === 0) {
    return
  }
  if (!isInt(index)) {
    throw new DataError('Only numerical values accepted for array index', 200)
  }
  // -1 means the last item; any other negative index would be stored as a
  // plain property of the array and dropped when the database is saved
  if (Number(index) < -1) {
    throw new DataError('Only -1 is accepted as a negative array index', 200)
  }
}

export function getArrayIndicies(arrayIndicies: string): string[] {
  if (arrayIndicies.length === 0) {
    return []
  }

  if (arrayIndicies.charAt(0) !== '[') {
    throw new Error('Invalid array syntax detected')
  }

  const indexValue = arrayIndicies.substring(1, arrayIndicies.indexOf(']'))
  validateArrayIndex(indexValue)

  const nextArrayIndex = indexValue.length + 2
  return [
    indexValue,
    ...getArrayIndicies(arrayIndicies.substring(nextArrayIndex)),
  ]
}
