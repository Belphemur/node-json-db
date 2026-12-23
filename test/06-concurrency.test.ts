import { Config } from "../src/lib/JsonDBConfig.js";
import { JsonDB } from "../src/JsonDB.js";
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'

describe('Concurrency', () => {
    let counter = 0;
    async function addData(db: JsonDB) {
        let k = `/record/key${counter}`;
        let record = {
            strval: `value ${counter}`,
            intval: counter
        };
        counter++;
        await db.push(k, record, false);
    }

    afterEach(() => {
        try {
            fs.rmSync("test-concurrent-write.json")
        }
        catch {
        }
        try {
            fs.rmSync("test-concurrent-read.json")
        }
        catch {
        }
    })

    describe('Multi push', () => {
        test('should not corrupt the data', async () => {
            const db = new JsonDB(new Config('test-concurrent-write'));
            db.resetData({});
            let promiseList = [];
            for (let i = 0; i < 10; i++) {
                // NOTE: pushing the promise without awaiting for it!
                promiseList.push(addData(db) as never);
            }

            // Represent multiple async contexts, all running concurrently
            await Promise.all(promiseList);

            const result = await db.getData("/");
            expect(result).toHaveProperty('record');
            for (let i = 0; i < 10; i++) {
                expect(result.record).toHaveProperty(`key${i}`)
                expect(result.record[`key${i}`].strval).toBe(`value ${i}`);
                expect(result.record[`key${i}`].intval).toBe(i);
            }
            expect(counter).toBe(10)
        })

    });
    describe('Multi getData', () => {
        test('should be blocking and wait for push to finish', async () => {
            const db = new JsonDB(new Config('test-concurrent-read'));
            let counter = 1;
            let record = {
                strval: `value ${counter}`,
                intval: counter
            };
            //We don't await the promise directly, to trigger a concurrent case
            const pushPromise = db.push(`/test/key${counter}`, record, false);
            const data = await db.getData("/test")

            await pushPromise;

            expect(data).toHaveProperty(`key${counter}`)
            expect(data[`key${counter}`]).toEqual(record);
        });
    });

    describe('Manual save and reload', () => {
        let dir: string
        let db: JsonDB
        const big = 'x'.repeat(300000)
        const readFile = () => JSON.parse(fs.readFileSync(path.join(dir, 'db.json'), 'utf8'))

        beforeEach(() => {
            dir = fs.mkdtempSync(path.join(os.tmpdir(), 'node-json-db-'))
        })
        afterEach(() => {
            fs.rmSync(dir, { recursive: true, force: true })
        })

        test('should not mix the output of two saves', async () => {
            db = new JsonDB(new Config(path.join(dir, 'db'), false))
            await db.push('/value', big)
            const firstSave = db.save()
            await db.push('/value', 'short')
            await Promise.all([firstSave, db.save()])

            expect(readFile()).toEqual({ value: 'short' })
        })

        test('should not read a half written file when reloading during a push', async () => {
            db = new JsonDB(new Config(path.join(dir, 'db'), true))
            await db.push('/big', big)
            const adapter = (db as any).config.adapter
            const writeAsync = adapter.writeAsync.bind(adapter)
            let reload: Promise<void> | undefined
            jest.spyOn(adapter, 'writeAsync').mockImplementationOnce(async (data: any) => {
                // The file is truncated first, then written
                fs.writeFileSync(path.join(dir, 'db.json'), '')
                reload = db.reload()
                await new Promise((resolve) => setTimeout(resolve, 50))
                await writeAsync(data)
            })

            await db.push('/key', 1)
            await reload

            expect(await db.getData('/')).toEqual({ big, key: 1 })
            expect(readFile()).toEqual({ big, key: 1 })
        })

        test('should still be usable after a failed save', async () => {
            db = new JsonDB(new Config(path.join(dir, 'db'), false))
            await expect(db.save()).rejects.toMatchObject({ id: 7 })
            await db.push('/key', 1)
            await db.save()
            expect(readFile()).toEqual({ key: 1 })
        })
    })
})
