import sharp from 'sharp';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const inputSvg = path.join(__dirname, '../public/favicon.svg');
const output192 = path.join(__dirname, '../public/icon-192.png');
const output512 = path.join(__dirname, '../public/icon-512.png');

async function generateIcons() {
  try {
    // Generate 192x192 PNG
    await sharp(inputSvg)
      .resize(192, 192)
      .png()
      .toFile(output192);
    
    console.log('Generated icon-192.png');
    
    // Generate 512x512 PNG
    await sharp(inputSvg)
      .resize(512, 512)
      .png()
      .toFile(output512);
    
    console.log('Generated icon-512.png');
    
  } catch (error) {
    console.error('Error generating icons:', error);
    process.exit(1);
  }
}

generateIcons();
