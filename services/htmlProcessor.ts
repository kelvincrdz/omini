import { GoogleGenAI, Type } from "@google/genai";
import { Chapter } from "../types";

// === 1. PIPELINE: TEXT NORMALIZATION ===

export const normalizeContent = (rawHtml: string): string => {
  if (!rawHtml) return "";
  const parser = new DOMParser();
  const doc = parser.parseFromString(rawHtml, 'text/html');

  const userContent = doc.querySelector('#userstuff') || doc.querySelector('.userstuff') || doc.querySelector('article') || doc.body;

  const cleanContainer = document.createElement('div');
  const allowedTags = ['P', 'DIV', 'SPAN', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'B', 'I', 'STRONG', 'EM', 'U', 'BR', 'HR', 'BLOCKQUOTE', 'IMG', 'A'];
  
  const cleanNode = (node: Node): Node | null => {
    if (node.nodeType === Node.TEXT_NODE) {
      return node.cloneNode(true);
    }
    if (node.nodeType === Node.ELEMENT_NODE) {
      const el = node as HTMLElement;
      const tagName = el.tagName.toUpperCase();
      if (allowedTags.includes(tagName)) {
        const newEl = document.createElement(tagName);
        if (el.hasAttribute('src')) newEl.setAttribute('src', el.getAttribute('src') || '');
        if (el.hasAttribute('href')) newEl.setAttribute('href', el.getAttribute('href') || '');
        if (el.hasAttribute('class')) newEl.setAttribute('class', el.getAttribute('class') || '');
        
        el.childNodes.forEach(child => {
            const cleanedChild = cleanNode(child);
            if (cleanedChild) newEl.appendChild(cleanedChild);
        });
        return newEl;
      } else {
        if (['SCRIPT', 'STYLE', 'FORM', 'INPUT', 'HEAD', 'META', 'LINK'].includes(tagName)) return null;
        
        const fragment = document.createDocumentFragment();
        el.childNodes.forEach(child => {
            const cleanedChild = cleanNode(child);
            if (cleanedChild) fragment.appendChild(cleanedChild);
        });
        return fragment;
      }
    }
    return null;
  };

  if (userContent) {
    userContent.childNodes.forEach(child => {
        const res = cleanNode(child);
        if (res) cleanContainer.appendChild(res);
    });
  }

  return cleanContainer.innerHTML;
};


// === 2. PIPELINE: STRUCTURE-AWARE TRANSLATION ===

export const translateChapter = async (
  chapter: Chapter, 
  apiKey: string, 
  targetLang: string
): Promise<Chapter> => {
  if (!apiKey) throw new Error("API Key required");

  const ai = new GoogleGenAI({ apiKey });
  const parser = new DOMParser();
  const doc = parser.parseFromString(chapter.originalContent, 'text/html');

  const walker = document.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT, null);
  const textNodes: { id: number; node: Node; text: string }[] = [];
  let currentNode: Node | null;
  let counter = 0;

  while ((currentNode = walker.nextNode())) {
    const text = currentNode.nodeValue?.trim();
    if (text && text.length > 1) {
      textNodes.push({ id: counter++, node: currentNode, text: text });
    }
  }

  if (textNodes.length === 0) {
    return { ...chapter, translatedContent: chapter.originalContent, isTranslated: true };
  }

  const BATCH_SIZE = 30; 
  const chunks = [];
  for (let i = 0; i < textNodes.length; i += BATCH_SIZE) {
    chunks.push(textNodes.slice(i, i + BATCH_SIZE));
  }

  for (const chunk of chunks) {
    const inputs = chunk.map(item => item.text);
    const prompt = `Translate the following fiction text segments to ${targetLang}. Return a JSON array of strings in the exact same order. Context: This is part of a book. Preserve tone and proper names.\n\nInput: ${JSON.stringify(inputs)}`;

    try {
        const response = await ai.models.generateContent({
            model: 'gemini-3-flash-preview',
            contents: prompt,
            config: {
                responseMimeType: 'application/json',
                responseSchema: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING }
                }
            }
        });

        const jsonStr = response.text || "[]";
        const translatedTexts = JSON.parse(jsonStr) as string[];

        if (translatedTexts.length === inputs.length) {
            chunk.forEach((item, index) => {
                if (item.node) {
                    item.node.nodeValue = translatedTexts[index];
                }
            });
        }
    } catch (e) {
        console.error("Translation chunk error:", e);
    }
  }

  return {
    ...chapter,
    translatedContent: doc.body.innerHTML,
    isTranslated: true
  };
};