const STORAGE_KEY = 'booknest_continue_reading';
const MAX_ITEMS = 24;

const safeParse = (raw) => {
  if (!raw) return [];
  try {
    const data = JSON.parse(raw);
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
};

const loadItems = () => {
  try {
    return safeParse(localStorage.getItem(STORAGE_KEY));
  } catch {
    return [];
  }
};

const saveItems = (items) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore storage failures
  }
};

const normalizeBookId = (bookId) => String(bookId || '').trim();

export const addContinueReading = ({ bookId, title, author, coverUrl }) => {
  const id = normalizeBookId(bookId);
  if (!id) return;

  const now = Date.now();
  const prev = loadItems();
  const next = [
    {
      bookId: id,
      title: title || 'Book',
      author: author || '',
      coverUrl: coverUrl || '',
      updatedAt: now
    },
    ...prev.filter((item) => normalizeBookId(item.bookId) !== id)
  ].slice(0, MAX_ITEMS);

  saveItems(next);
};

export const removeContinueReading = (bookId) => {
  const id = normalizeBookId(bookId);
  if (!id) return;
  const prev = loadItems();
  const next = prev.filter((item) => normalizeBookId(item.bookId) !== id);
  saveItems(next);
};

export const getContinueReading = () => loadItems();

export const clearContinueReading = () => saveItems([]);

export const pruneContinueReadingToOwnedBooks = (borrowed = [], purchased = []) => {
  const allowed = new Set();

  (Array.isArray(borrowed) ? borrowed : []).forEach((entry) => {
    const id = normalizeBookId(entry?.book?._id || entry?.bookId || entry?._id);
    if (id) allowed.add(id);
  });

  (Array.isArray(purchased) ? purchased : []).forEach((entry) => {
    const id = normalizeBookId(entry?.book?._id || entry?.bookId || entry?._id);
    if (id) allowed.add(id);
  });

  const kept = loadItems().filter((item) => allowed.has(normalizeBookId(item.bookId)));
  saveItems(kept);
  return kept;
};

