'use strict';

function tokenize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length >= 2);
}

function termFreq(tokens) {
  const freq = new Map();
  for (const token of tokens) freq.set(token, (freq.get(token) || 0) + 1);
  return freq;
}

function hashedEmbedding(text, dims = 64) {
  const vector = new Array(dims).fill(0);
  for (const token of tokenize(text)) {
    let hash = 2166136261;
    for (let i = 0; i < token.length; i += 1) {
      hash ^= token.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const index = Math.abs(hash) % dims;
    vector[index] += 1;
  }
  const norm = Math.sqrt(vector.reduce((sum, value) => sum + value * value, 0)) || 1;
  return vector.map((value) => value / norm);
}

function cosine(a, b) {
  let sum = 0;
  for (let i = 0; i < a.length; i += 1) sum += a[i] * b[i];
  return sum;
}

function buildIndex(documents) {
  const docs = (documents || []).map((doc, index) => {
    const tokens = tokenize(`${doc.title || ''} ${doc.text || ''}`);
    return {
      id: doc.id || String(index),
      url: doc.url || null,
      title: doc.title || null,
      text: doc.text || '',
      tokens,
      tf: termFreq(tokens),
      embedding: hashedEmbedding(`${doc.title || ''} ${doc.text || ''}`),
    };
  });
  const df = new Map();
  for (const doc of docs) {
    for (const token of new Set(doc.tokens)) df.set(token, (df.get(token) || 0) + 1);
  }
  return { docs, df, size: docs.length };
}

function idf(index, token) {
  const df = index.df.get(token) || 0;
  return Math.log((index.size + 1) / (df + 1)) + 1;
}

function lexicalScore(index, doc, queryTokens) {
  let score = 0;
  for (const token of queryTokens) {
    const tf = doc.tf.get(token) || 0;
    if (!tf) continue;
    score += (1 + Math.log(tf)) * idf(index, token);
  }
  return score;
}

function searchIndex(index, query, options = {}) {
  const started = Date.now();
  const queryTokens = tokenize(query);
  const queryEmbedding = hashedEmbedding(query);
  const limit = options.limit || 5;
  const ranked = index.docs.map((doc) => {
    const lexical = lexicalScore(index, doc, queryTokens);
    const semantic = cosine(queryEmbedding, doc.embedding);
    return {
      id: doc.id,
      url: doc.url,
      title: doc.title,
      lexical_score: Math.round(lexical * 1000) / 1000,
      embedding_score: Math.round(semantic * 1000) / 1000,
      score: Math.round(((lexical * 0.7) + (semantic * 0.3)) * 1000) / 1000,
      excerpt: String(doc.text || '').slice(0, 240),
    };
  }).filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
  return {
    query,
    method: 'local_tfidf_hashed_embedding',
    hosted_model: false,
    latency_ms: Date.now() - started,
    results: ranked,
  };
}

function pagesToDocuments(pages, slug) {
  return (pages || []).map((page, index) => ({
    id: `${slug || 'page'}:${index}`,
    url: page.url,
    title: page.role || page.url,
    text: page.text || '',
  }));
}

module.exports = {
  tokenize,
  hashedEmbedding,
  cosine,
  buildIndex,
  searchIndex,
  pagesToDocuments,
};
