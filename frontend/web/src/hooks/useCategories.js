import { useEffect, useState } from 'react';
import { productApi } from '../services/api';

// Active categories (managed in Admin > Categories), loaded once per page load.
let cached = null;
let inflight = null;

function load() {
  if (cached) return Promise.resolve(cached);
  if (!inflight) {
    inflight = productApi.get('/categories')
      .then((res) => { cached = res.data.categories || []; return cached; })
      .catch(() => [])
      .finally(() => { inflight = null; });
  }
  return inflight;
}

export default function useCategories() {
  const [categories, setCategories] = useState(cached || []);
  useEffect(() => {
    let alive = true;
    load().then((list) => { if (alive) setCategories(list); });
    return () => { alive = false; };
  }, []);
  return categories;
}
