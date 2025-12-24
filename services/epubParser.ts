import JSZip from 'jszip';
import { Book, Chapter, ProcessingStatus } from '../types';
import { normalizeContent } from './htmlProcessor';

const generateId = () => Math.random().toString(36).substr(2, 9);

const resolvePath = (base: string, relative: string): string => {
  const stack = base.split('/');
  stack.pop();
  const parts = relative.split('/');
  for (const part of parts) {
    if (part === '.') continue;
    if (part === '..') {
      stack.pop();
    } else {
      stack.push(part);
    }
  }
  return stack.join('/');
};

const fileToBase64 = async (zip: JSZip, path: string): Promise<string | null> => {
  const decodedPath = decodeURIComponent(path);
  const file = zip.file(decodedPath) || zip.file(path);
  if (!file) return null;
  const blob = await file.async('blob');
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result as string);
    reader.readAsDataURL(blob);
  });
};

export const parseEpub = async (file: File): Promise<Book> => {
  const zip = await JSZip.loadAsync(file);
  const containerXml = await zip.file('META-INF/container.xml')?.async('string');
  if (!containerXml) throw new Error('Invalid EPUB: No container.xml');

  const parser = new DOMParser();
  const containerDoc = parser.parseFromString(containerXml, 'application/xml');
  const rootFile = containerDoc.querySelector('rootfile');
  const opfPath = rootFile?.getAttribute('full-path');
  if (!opfPath) throw new Error('Invalid EPUB: No Rootfile found');

  const opfContent = await zip.file(opfPath)?.async('string');
  if (!opfContent) throw new Error('Invalid EPUB: OPF file missing');
  const opfDoc = parser.parseFromString(opfContent, 'application/xml');

  // Metadata - handles namespaces loosely
  const title = opfDoc.getElementsByTagName('dc:title')[0]?.textContent || opfDoc.getElementsByTagName('title')[0]?.textContent || 'Untitled';
  const author = opfDoc.getElementsByTagName('dc:creator')[0]?.textContent || opfDoc.getElementsByTagName('creator')[0]?.textContent || 'Unknown';
  const language = opfDoc.getElementsByTagName('dc:language')[0]?.textContent || 'en';
  
  const manifestItems = Array.from(opfDoc.querySelectorAll('manifest > item'));
  const manifest: Record<string, string> = {};
  manifestItems.forEach(item => {
    const id = item.getAttribute('id');
    const href = item.getAttribute('href');
    if (id && href) manifest[id] = href;
  });

  const spineItems = Array.from(opfDoc.querySelectorAll('spine > itemref'));
  const spineIds = spineItems.map(item => item.getAttribute('idref')).filter(id => id && manifest[id]);

  let coverPath = null;
  const metaCover = opfDoc.querySelector('metadata > meta[name="cover"]');
  if (metaCover) {
    const coverId = metaCover.getAttribute('content');
    if (coverId && manifest[coverId]) coverPath = resolvePath(opfPath, manifest[coverId]);
  }
  if (!coverPath) {
    const coverItem = Array.from(opfDoc.querySelectorAll('manifest > item')).find(item => 
      item.getAttribute('properties')?.includes('cover-image') || 
      item.getAttribute('id')?.toLowerCase().includes('cover')
    );
    if (coverItem) coverPath = resolvePath(opfPath, coverItem.getAttribute('href')!);
  }

  const contentMap: Record<string, Chapter> = {};
  const chapterOrder: string[] = [];
  let chapterIndex = 1;

  for (const itemId of spineIds) {
    if (!itemId) continue;
    const relativeHref = manifest[itemId];
    const fullPath = resolvePath(opfPath, relativeHref);
    const file = zip.file(fullPath);
    if (!file) continue;

    const htmlContent = await file.async('string');
    // Try XHTML first, fallback to HTML if body is missing
    let chapterDoc = parser.parseFromString(htmlContent, 'application/xhtml+xml');
    if (!chapterDoc.body || chapterDoc.querySelector('parsererror')) {
        chapterDoc = parser.parseFromString(htmlContent, 'text/html');
    }

    const images = Array.from(chapterDoc.querySelectorAll('img, image'));
    for (const img of images) {
      const src = img.getAttribute('src') || img.getAttribute('xlink:href');
      if (src && !src.startsWith('http') && !src.startsWith('data:')) {
        const imageFullPath = resolvePath(fullPath, src);
        const base64 = await fileToBase64(zip, imageFullPath);
        if (base64) {
            img.setAttribute('src', base64);
            if (img.tagName.toLowerCase() === 'image') {
                 // Convert SVG image to standard img or keep but fix href
                 img.removeAttribute('xlink:href');
            }
        }
      }
    }

    const contentSource = chapterDoc.body ? chapterDoc.body.innerHTML : htmlContent;
    const cleanHtml = normalizeContent(contentSource);
    const chapterTitle = chapterDoc.querySelector('h1, h2, h3, title')?.textContent?.trim() || `Chapter ${chapterIndex}`;
    const chapterId = generateId();

    contentMap[chapterId] = {
      id: chapterId,
      title: chapterTitle,
      originalContent: cleanHtml,
      isTranslated: false
    };
    chapterOrder.push(chapterId);
    chapterIndex++;
  }

  let coverUrl = undefined;
  if (coverPath) {
     const b64 = await fileToBase64(zip, coverPath);
     if (b64) coverUrl = b64;
  }

  return {
    id: generateId(),
    title,
    author,
    coverUrl,
    originalLanguage: language,
    targetLanguage: 'pt-br',
    status: ProcessingStatus.IDLE,
    totalChapters: chapterOrder.length,
    progress: 0,
    lastRead: Date.now(),
    chapterOrder,
    contentMap
  };
};