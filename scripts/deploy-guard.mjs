// Refuses `pnpm run deploy` to production: `goalkeep-v4` carries goalkeep.org
// and ships only through `pnpm deploy:production`. Everything else deploys to
// the `goalkeep-v5` preview.
import { readFileSync } from "node:fs"

const FROZEN = ["goalkeep-v4"]
const { name } = JSON.parse(readFileSync("dist/server/wrangler.json", "utf8"))

if (FROZEN.includes(name)) {
  console.error(
    `refusing to deploy: '${name}' is production; use pnpm deploy:production`
  )
  process.exit(1)
}
console.log(`deploying worker '${name}'`)
