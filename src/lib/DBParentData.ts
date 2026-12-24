import {ArrayInfo} from "#/lib/ArrayInfo.js"
import {DataError} from "#/lib/Errors.js"
import {KeyValue, setOwnProperty} from "#/lib/Utils.js"
import {JsonDB} from "#/JsonDB.js"

export class DBParentData {
    readonly parent?: string
    readonly data: KeyValue
    readonly db: JsonDB
    readonly dataPath: string


    constructor(data: any, db: JsonDB, dataPath: string, parent?: string) {
        this.parent = parent
        this.data = data
        this.db = db
        this.dataPath = dataPath
    }

    /**
     * Check if it's an array
     * @param deletion
     */
    private checkArray(deletion: boolean = false): ArrayInfo | null {
        const arrayInfo = ArrayInfo.processArray(this.parent)
        if (arrayInfo && (!arrayInfo.append || deletion) && !this.isValidIndex(arrayInfo)) {
            throw new DataError("DataPath: /" + this.dataPath + ". Can't find index " + arrayInfo.index + " in array " + arrayInfo.property, 10)
        }

        return arrayInfo
    }

    /**
     * Check the index in the array of the last segment (users[1] checks this.data.users).
     * ArrayInfo gets that array, not this.data: when this.data is itself an array
     * (/list/users[1]), ArrayInfo would use it in place of the missing users array.
     * @param arrayInfo
     */
    private isValidIndex(arrayInfo: ArrayInfo): boolean {
        const array = this.data[arrayInfo.property]
        return Array.isArray(array) && arrayInfo.isValid(array)
    }

    /**
     * Get the data linked to this path
     */
    public getData(): any {
        if (this.parent === undefined) {
            return this.data
        }
        const arrayInfo = this.checkArray()
        if (arrayInfo) {
            // An append path is not checked above, so the parent can be null here
            return arrayInfo.getData(this.data?.[arrayInfo.property])
        } else {
            // Only own keys count: every object inherits `constructor`, `toString`, etc.
            return Object.prototype.hasOwnProperty.call(this.data, this.parent)
                ? this.data[this.parent]
                : undefined
        }
    }

    /**
     * Set the data to the wanted path
     * @param toSet
     */
    public setData(toSet: any): void {
        if (this.parent === undefined) {
            this.db.resetData(toSet)
            return
        }

        const arrayInfo = ArrayInfo.processArray(this.parent)
        if (arrayInfo) {
            if (!Object.prototype.hasOwnProperty.call(this.data, arrayInfo.property)) {
                setOwnProperty(this.data, arrayInfo.property, [])
            } else if (!Array.isArray(this.data[arrayInfo.property])) {
                throw new DataError("DataPath: /" + this.dataPath + ". " + arrayInfo.property + " is not an array.", 11)
            }
            arrayInfo.setData(this.data, toSet)
        } else {
            setOwnProperty(this.data, this.parent, toSet)
        }

    }

    /**
     * Delete the data of the current path
     */
    public delete(): void {
        if (this.parent === undefined) {
            this.db.resetData({})
            return
        }
        const arrayInfo = this.checkArray(true)
        if (arrayInfo) {
            arrayInfo.delete(this.data[arrayInfo.property])
        } else {
            delete this.data[this.parent]
        }
    }
}