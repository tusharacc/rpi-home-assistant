import path from 'path'
import { config } from 'dotenv'
import { REPO_ROOT } from '../../paths'

config({ path: path.join(REPO_ROOT, '.env') })
