import * as fs from 'fs'
import * as path from 'path'

describe('Published package', () => {
    // Node.js before 24.14 (so also 20 and 22) rejects "#/..." imports, and the
    // types can't be resolved by users either: src/ is not part of the package.
    test('should only use relative imports between the source files', () => {
        const src = path.join(__dirname, '..', 'src')
        const files = (fs.readdirSync(src, { recursive: true }) as string[]).filter((file) => file.endsWith('.ts'))
        expect(files).toContain('JsonDB.ts')

        const withSubpathImport = files.filter((file) =>
            /(from|import|require\()\s*['"]#/.test(fs.readFileSync(path.join(src, file), 'utf8'))
        )
        expect(withSubpathImport).toEqual([])
    })
})
