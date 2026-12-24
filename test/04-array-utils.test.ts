import {JsonDB} from '../src/JsonDB.js'
import * as fs from 'fs'
import {Config} from "../src/lib/JsonDBConfig.js"


describe('Array Utils', () => {
    const db = new JsonDB(new Config('test/recipe', true, true))
    describe('get number of item in an array', () => {
        test('should have the correct count of an array', async () => {
            const recipe_1 = {
                id: 65464646155,
                name: 'Cheesecake',
                category: 'Dessert',
            }
            const recipe_2 = {
                id: 78687873783,
                name: 'Cheeseburger',
                category: 'Dish',
            }
            const recipe_3 = {id: 12335373873, name: 'Soup', category: 'Starter'}
            await db.push('/recipes[0]', recipe_1, true)
            await db.push('/recipes[1]', recipe_2, true)
            await db.push('/recipes[2]', recipe_3, true)

            expect(await db.count('/recipes')).toBe(3)
        })
    })
    describe('get index of item in an array', () => {
        test('should get the index of the current value', async () => {
            const recipe_1 = {
                id: '65464646155',
                name: 'Cheesecake',
                category: 'Dessert',
            }
            const recipe_2 = {id: '78687873783', name: 'Gratin', category: 'Dish'}
            const recipe_3 = {
                id: '12335373873',
                name: 'Soupe',
                category: 'Starter',
            }
            await db.push('/recipes[0]', recipe_1, true)
            await db.push('/recipes[1]', recipe_2, true)
            await db.push('/recipes[2]', recipe_3, true)

            expect(await db.getIndex('/recipes', '65464646155')).toBe(0)
            expect(await db.getIndex('/recipes', '78687873783')).toBe(1)
            expect(await db.getIndex('/recipes', '12335373873')).toBe(2)

            await db.delete('/recipes[' + await db.getIndex('/recipes', '78687873783') + ']')

            expect(await db.getIndex('/recipes', '65464646155')).toBe(0)
            expect(await db.getIndex('/recipes', '12335373873')).toBe(1)
        })

        test('should get the index of the current value with anything but id', async () => {
            const recipe_1 = {
                test: '65464646155',
                name: 'Cheesecake',
                category: 'Dessert',
            }
            const recipe_2 = {
                test: '78687873783',
                name: 'Gratin',
                category: 'Dish',
            }
            const recipe_3 = {
                test: '12335373873',
                name: 'Soupe',
                category: 'Starter',
            }
            await db.push('/recipes[0]', recipe_1, true)
            await db.push('/recipes[1]', recipe_2, true)
            await db.push('/recipes[2]', recipe_3, true)

            expect(await db.getIndex('/recipes', '65464646155', 'test')).toBe(0)
            expect(await db.getIndex('/recipes', '78687873783', 'test')).toBe(1)
            expect(await db.getIndex('/recipes', '12335373873', 'test')).toBe(2)
        })
        test('should get the index of the current value with anything but numerical', async () => {
            const recipe_1 = {
                test: 65464646155,
                name: 'Cheesecake',
                category: 'Dessert',
            }
            const recipe_2 = {test: 78687873783, name: 'Gratin', category: 'Dish'}
            const recipe_3 = {
                test: 12335373873,
                name: 'Soupe',
                category: 'Starter',
            }
            await db.push('/recipes[0]', recipe_1, true)
            await db.push('/recipes[1]', recipe_2, true)
            await db.push('/recipes[2]', recipe_3, true)

            expect(await db.getIndex('/recipes', 65464646155, 'test')).toBe(0)
            expect(await db.getIndex('/recipes', 78687873783, 'test')).toBe(1)
            expect(await db.getIndex('/recipes', 12335373873, 'test')).toBe(2)
        })

        test('should get the index of an array with string', async () => {
            await db.push('/indexValue[]', 'abc', true)
            await db.push('/indexValue[]', 'def', true)
            await db.push('/indexValue[]', 'gh', true)

            expect(await db.getIndexValue('/indexValue', 'abc')).toBe(0)
            expect(await db.getIndexValue('/indexValue', 'def')).toBe(1)
            expect(await db.getIndexValue('/indexValue', 'gh')).toBe(2)
        })
    })
    describe('Nested array', () => {
        test('get data of a nested array', async () => {
            await db.push('/nested/0/array', [['test', 'test2']], true)
            expect(await db.getData('/nested/0/array[0][0]')).toBe('test')
        })
        test('append data to a nested array', async () => {
            await db.push('/nested/1/array', [['test', 'test2']], true)
            await db.push('/nested/1/array[0][]', 'test3', true)
            expect(await db.getData('/nested/1/array[0][2]')).toBe('test3')
        })
        test('get data of a multiple nested array', async () => {
            await db.push('/nested/0/array', [[['test', 'test2']]], true)
            expect(await db.getData('/nested/0/array[0][0][0]')).toBe('test')
        })
        test('should delete array index at specified position', async () => {
            await db.push('/nested/0/array', [
                ['abc', 'def'],
                ['hij', 'klmn'],
            ])
            await db.delete('/nested/0/array[0][0]')
            expect(await db.getData('/nested/0/array[0][0]')).toBe('def')
        })
        describe('', () => {
            beforeEach(async () => [
                await db.push('/nested/0/array', [
                    [['abc', 'def'], [['hij', 'klmn']]],
                    ['123', '456'],
                    ['789', '100'],
                ]),
            ])
            test('should have the correct counts', async () => {
                // first level
                expect(await db.count('/nested/0/array')).toBe(3)
                // second level
                expect(await db.count('/nested/0/array[0]')).toBe(2)
                expect(await db.count('/nested/0/array[1]')).toBe(2)
                expect(await db.count('/nested/0/array[2]')).toBe(2)
                // third level
                expect(await db.count('/nested/0/array[0][0]')).toBe(2)
                // fourth level
                expect(await db.count('/nested/0/array[0][1][0]')).toBe(2)
            })
            test('should have correct information after delete', async () => {
                const deepestArrayParentQuery = '/nested/0/array[0][1][0]'
                const deepestArrayEntryQuery = `${deepestArrayParentQuery}[0]`
                // validate array value before delete
                expect(await db.getData(deepestArrayEntryQuery)).toBe('hij')

                await db.delete(deepestArrayEntryQuery)
                // validate array value after delete
                expect(await db.count(deepestArrayParentQuery)).toBe(1)
                expect(await db.getData(deepestArrayEntryQuery)).toBe('klmn')
            })

            test('should return the last entry for an array when using -1', async () => {
                // first level
                expect(await db.getData('/nested/0/array[-1][0]')).toBe('789')
                // second level
                expect(await db.getData('/nested/0/array[0][-1]')).toEqual([['hij', 'klmn']])
                // third level
                expect(await db.getData('/nested/0/array[0][-1][-1]')).toEqual([
                    'hij',
                    'klmn',
                ])
                // fourth level
                expect(await db.getData('/nested/0/array[0][-1][-1][-1]')).toBe('klmn')
            })

            test('should delete last entry when using -1', async () => {
                await db.delete('/nested/0/array[0][-1][-1][-1]')
                expect(await db.count('/nested/0/array[0][-1][-1]')).toBe(1)
                expect(await db.getData('/nested/0/array[0][-1][-1][0]')).toBe('hij')
                await expect(db.getData('/nested/0/array[0][-1][-1][1]')).rejects.toMatchObject({ id: 10 })
            })

            test('should add to the last entry when using -1', async () => {
                await db.push('/nested/0/array[0][-1][-1][]', 'lastRecord')
                expect(await db.count('/nested/0/array[0][-1][-1]')).toBe(3)
                expect(await db.getData('/nested/0/array[0][-1][-1][2]')).toBe('lastRecord')
            })
        })
        test('should not find a missing index of a nested array, like a one-level array', async () => {
            await db.push('/nested/2/array', [[1, 2], []], true)
            expect(await db.exists('/nested/2/array[5]')).toBe(false)
            expect(await db.exists('/nested/2/array[0][5]')).toBe(false)
            expect(await db.exists('/nested/2/array[1][-1]')).toBe(false)
            expect(await db.exists('/nested/2/array[0][1]')).toBe(true)
            await expect(db.getData('/nested/2/array[0][5]')).rejects.toMatchObject({ id: 10 })
            expect(await db.getObjectDefault('/nested/2/array[0][5]', 'default')).toBe('default')
        })
        test('should throw a DataError, not a TypeError, when an inner array is missing', async () => {
            await db.push('/nested/3/array', [[1, 2]], true)
            await expect(db.delete('/nested/3/array[1][0]')).rejects.toMatchObject({ id: 10 })
            await expect(db.push('/nested/3/array[1][0]', { a: 1 }, false)).rejects.toMatchObject({ id: 10 })
            expect(await db.getData('/nested/3/array')).toEqual([[1, 2]])
        })
        test('should push a property into the inner array, not the outer one', async () => {
            await db.push('/nested/4/array', [[{ id: 1 }], [{ id: 2 }]], true)
            await db.push('/nested/4/array[0][]/id', 3)
            await db.push('/nested/4/array[-1][]/id', 4)
            await db.push('/nested/4/array[0][2]/id', 5)
            await db.push('/nested/4/array[0][0]/name', 'first')
            expect(await db.getData('/nested/4/array')).toEqual([
                [{ id: 1, name: 'first' }, { id: 3 }, { id: 5 }],
                [{ id: 2 }, { id: 4 }]
            ])
        })
        test('should create missing inner arrays when pushing', async () => {
            await db.push('/nested/5/a[0][0]/id', 1)
            await db.push('/nested/5/b[0][0]', 1)
            await db.push('/nested/5/c[0][]', 1)
            await db.push('/nested/5/d[0][-1][]/id', 1)
            await db.push('/nested/5/e', [null])
            await db.push('/nested/5/e[0][1]', 1)
            expect(await db.getData('/nested/5')).toEqual({
                a: [[{ id: 1 }]],
                b: [[1]],
                c: [[1]],
                d: [[[{ id: 1 }]]],
                e: [[undefined, 1]]
            })
        })
        test('should throw a DataError when an inner item is not an array', async () => {
            await db.push('/nested/6/array', [1, { id: 1 }], true)
            await expect(db.push('/nested/6/array[0][0]', 2)).rejects.toMatchObject({ id: 11 })
            await expect(db.push('/nested/6/array[0][0]/id', 2)).rejects.toMatchObject({ id: 11 })
            await expect(db.push('/nested/6/array[1][]', 2)).rejects.toMatchObject({ id: 11 })
            await expect(db.push('/nested/6/array[1][-1]', 2)).rejects.toMatchObject({ id: 11 })
            await expect(db.push('/nested/6/array[1][-1][0]', 2)).rejects.toMatchObject({ id: 11 })
            expect(await db.getData('/nested/6/array')).toEqual([1, { id: 1 }])
        })
    })
    describe('Nested array regex', () => {
        // Test added to play with the regex
        test('should find index for nested array', async () => {
            const arrayRegex = () => /^([\.0-9a-zA-Z_$\-][0-9a-zA-Z_\-$\.]*)(.*)/gm
            const arrayIndexRegex = arrayRegex()
            const match = arrayIndexRegex.exec('array[1][2]')
            let property = ''
            let nestedArrayIndicies = [] as any[]
            if (match != null && match[2]) {
                // Match 1 = property name
                // Match 2 = Array or Nested Arrays
                property = match[1]
                const nestedArrayMatches = match[2].toString()
                nestedArrayIndicies = [
                    // matchAll to support [5] and []
                    ...nestedArrayMatches.matchAll(/\[(.*?)\]/g),
                ].map((match) => match[1])
            }
            expect(property).toBe('array')
            expect(nestedArrayIndicies[0]).toEqual('1')
            expect(nestedArrayIndicies[1]).toEqual('2')
        })
    })
    describe('To router path style to normal path', () => {
        test('should convert a router style path to a normal path', async () => {
            const recipe_1 = {
                id: '78687873783', 
                name: 'Gratin', 
                category: 'Dish',
            }
            const recipe_2 = {
                id: '65464646155',
                name: 'Cheesecake',
                category: 'Dessert',
                nested: [
                    {
                        id: '458445',
                        name: 'test-1',
                    },
                    {
                        id: '88488',
                        name: 'test-2',
                    },
                    {
                        id: '458455',
                        name: 'test-3',
                    },
                ],
            }
            const recipe_3 = {
                id: '12335373873',
                name: 'Soupe',
                category: 'Starter',
            }
            await db.push('/recipes[0]', recipe_1, true)
            await db.push('/recipes[1]', recipe_2, true)
            await db.push('/recipes[2]', recipe_3, true)

            const routerPathStyle = '/recipes/65464646155/nested/88488'

            const normalPath = await db.fromPath(routerPathStyle)

            expect(normalPath).toEqual('/recipes[1]/nested[1]')
        })
        test('should convert a router style path to a normal path using other propertyName', async () => {
            const recipe_1 = {
                _id: '78687873783', 
                name: 'Gratin', 
                category: 'Dish',
            }
            const recipe_2 = {
                _id: '65464646155',
                name: 'Cheesecake',
                category: 'Dessert',
                nested: [
                    {
                        _id: '458445',
                        name: 'test-1',
                    },
                    {
                        _id: '88488',
                        name: 'test-2',
                    },
                    {
                        _id: '458455',
                        name: 'test-3',
                    },
                ],
            }
            const recipe_3 = {
                _id: '12335373873',
                name: 'Soupe',
                category: 'Starter',
            }
            await db.push('/recipes[0]', recipe_1, true)
            await db.push('/recipes[1]', recipe_2, true)
            await db.push('/recipes[2]', recipe_3, true)

            const routerPathStyle = '/recipes/65464646155/nested/88488'

            const normalPath = await db.fromPath(routerPathStyle, '_id')

            expect(normalPath).toEqual('/recipes[1]/nested[1]')
        })
        test('should throw when an id is not in the array instead of pointing to the last item', async () => {
            await db.push('/recipes', [
                { id: '1', name: 'Gratin', nested: [{ id: 'a' }, { id: 'b' }] },
                { id: '2', name: 'Cheesecake' },
            ], true)

            await expect(db.fromPath('/recipes/999')).rejects.toThrow(
                'DataPath: /recipes/999 not found.'
            )
            await expect(db.fromPath('/recipes/1/nested/zzz')).rejects.toThrow(
                'DataPath: /recipes[0]/nested/zzz not found.'
            )
            await expect(db.fromPath('/recipes/999')).rejects.toMatchObject({ id: 13 })
            await expect(db.fromPath('/recipes/1/nested/zzz')).rejects.toMatchObject({ id: 13 })
            expect(await db.fromPath('/recipes/1/nested/b')).toEqual('/recipes[0]/nested[1]')
        })
        test('should skip null items, like the holes a reload turns them into', async () => {
            await db.push('/recipes', [{ id: '1' }], true)
            // Leaves a hole at [1], which is saved and loaded back as null
            await db.push('/recipes[2]', { id: '3', nested: [null, { id: 'b' }] }, true)
            const reloaded = new JsonDB(new Config('test/recipe', true, true))

            expect(await reloaded.getData('/recipes[1]')).toBeNull()
            expect(await reloaded.getIndex('/recipes', '3')).toBe(2)
            expect(await reloaded.getIndex('/recipes', '2')).toBe(-1)
            expect(await reloaded.fromPath('/recipes/3/nested/b')).toEqual('/recipes[2]/nested[1]')
        })
        test('should keep every level when a key comes back deeper in the path', async () => {
            await db.push('/comments', [
                {
                    id: '1',
                    replies: [
                        { id: '7', replies: [] },
                        { id: '2', replies: [{ id: '3', text: 'deep' }] },
                    ],
                },
            ], true)

            const normalPath = await db.fromPath('/comments/1/replies/2/replies/3')

            expect(normalPath).toEqual('/comments[0]/replies[1]/replies[0]')
            expect(await db.getData(normalPath)).toEqual({ id: '3', text: 'deep' })
        })
        test('should keep the order of integer-like keys', async () => {
            await db.push('/years', [{ id: 'a', '2024': [{ id: 'x' }, { id: 'b' }] }], true)

            expect(await db.fromPath('/years/a/2024/b')).toEqual('/years[0]/2024[1]')
        })
        test('should match number ids against the text of the path', async () => {
            await db.push('/users', [
                { id: 1, name: 'a' },
                { id: 2, name: 'b', posts: [{ id: 10 }, { id: 11, title: 'second' }] },
            ], true)

            expect(await db.fromPath('/users/2')).toEqual('/users[1]')
            const normalPath = await db.fromPath('/users/2/posts/11')
            expect(normalPath).toEqual('/users[1]/posts[1]')
            expect(await db.getData(normalPath)).toEqual({ id: 11, title: 'second' })
            await expect(db.fromPath('/users/3')).rejects.toMatchObject({ id: 13 })
        })
        test('should prefer an exact string id over a number id with the same text', async () => {
            await db.push('/users', [{ id: 2, name: 'number' }, { id: '2', name: 'string' }], true)

            expect(await db.fromPath('/users/2')).toEqual('/users[1]')
        })
        test('should return a DataPath with the configured separator', async () => {
            const dotDb = new JsonDB(new Config('test/recipe-dot', false, false, '.'))
            await dotDb.push('.recipes', [
                { id: 'a' },
                { id: 'b', nested: [{ id: 'x' }, { id: 'y', name: 'deep' }] },
            ], true)

            const normalPath = await dotDb.fromPath('/recipes/b/nested/y')
            expect(normalPath).toEqual('.recipes[1].nested[1]')
            expect(await dotDb.getData(normalPath)).toEqual({ id: 'y', name: 'deep' })
            await expect(dotDb.fromPath('/recipes/b/nested/z')).rejects.toThrow(
                'DataPath: .recipes[1].nested.z not found.'
            )
        })
    })
    describe('Cleanup', () => {
        test('should remove the test files', async () => {
            fs.unlinkSync('test/recipe.json')
            fs.unlinkSync('test/recipe-dot.json')
        })
    })
})
