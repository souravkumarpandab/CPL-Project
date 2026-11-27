import { execFile } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCRIPT_PATH = path.join(__dirname, 'faceDetect.py');

export async function detectFaceInFile(filePath) {
  for (const pyBin of ['python', 'python3']) {
    try {
      const { stdout } = await execFileAsync(pyBin, [SCRIPT_PATH, filePath], {
        timeout: 8000,
      });
      const parsed = JSON.parse(String(stdout || '').trim() || '{}');
      if (parsed && parsed.detected) {
        return parsed;
      }
      return null;
    } catch {
      // try next python binary name
    }
  }
  return null;
}
