/** Fixed NPR per purchase (physical and e-book). Always Rs. 500 for every book purchase. */
const BOOK_SALE_PRICE_NPR = 500;

/**
 * Client-side NPR price for buying physical vs e-book (must match backend resolveSaleNpr).
 */
export function resolveSaleNprClient(book, format) {
  if (!book) return 0;
  return Math.round(BOOK_SALE_PRICE_NPR);
}

/** Default purchase format for cart when book is not "both". */
export function defaultPurchaseFormat(book) {
  const t = book?.bookType || 'physical';
  if (t === 'ebook') return 'ebook';
  return 'physical';
}

export function canBuyPhysical(book) {
  if (!book?.isForSale) return false;
  const t = book.bookType || 'physical';
  if (t === 'ebook') return false;
  return resolveSaleNprClient(book, 'physical') > 0;
}

export function canBuyEbook(book) {
  const t = book.bookType || 'physical';
  if (t === 'physical') return false;
  if (!book.hasEbook) return false;
  return resolveSaleNprClient(book, 'ebook') > 0;
}
