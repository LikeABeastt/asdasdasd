/**
 * useFileText.js
 * Since we have no Firebase Storage, extractedText is stored
 * directly in the Firestore file document.
 * This hook just returns that cached text — zero Storage reads.
 */
export function getFileText(fileDoc) {
  if (!fileDoc?.extractedText || fileDoc.extractedText.length < 20) {
    throw new Error('This file has no extracted text yet. Try re-uploading it.')
  }
  return fileDoc.extractedText
}
