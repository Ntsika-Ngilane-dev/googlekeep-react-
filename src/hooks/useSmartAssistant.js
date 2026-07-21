import { useCallback } from 'react';

const keywordToTags = {
  ai: ['ai', 'intelligence'],
  llm: ['llm', 'prompting'],
  prompt: ['prompt', 'prompting'],
  agent: ['agent', 'automation'],
  rag: ['rag', 'retrieval'],
  vector: ['vector', 'embeddings'],
  model: ['model', 'ml'],
  workflow: ['workflow', 'ops'],
  roadmap: ['roadmap', 'planning'],
  launch: ['launch', 'delivery'],
  research: ['research', 'analysis'],
  design: ['design', 'ux'],
  client: ['client', 'stakeholder'],
  finance: ['finance', 'budget'],
  family: ['family', 'personal'],
  travel: ['travel', 'trip'],
  grocery: ['grocery', 'shopping'],
  birthday: ['birthday', 'celebration'],
};

const normalizeTag = (tag) => tag.trim().toLowerCase().replace(/\s+/g, '-');

export const normalizeTags = (rawTags = []) => {
  const values = Array.isArray(rawTags) ? rawTags : String(rawTags || '').split(',');

  return Array.from(
    new Set(
      values
        .map((tag) => normalizeTag(tag))
        .filter(Boolean)
    )
  );
};

export function useSmartAssistant() {
  // Simple in-memory classifier and explainability
  const trainData = {
    ai: [
      'llm prompt engineering agent pipeline model embeddings vector retrieval rag langchain',
      'production prompt design evaluation metrics LLM agent orchestration',
      'prompt, model, embeddings, retrieval, pipeline, agent, copilot, autogen'
    ],
    work: [
      'meeting deadline project client report roadmap launch stakeholder',
      'weekly goals stand-up planning sprint review retro'
    ],
    personal: [
      'grocery family trip birthday dinner movie party travel'
    ],
    ideas: [
      'idea design brainstorm prototype research experiment'
    ],
  };

  const tokenize = (s) => String(s || '').toLowerCase().split(/\W+/).filter(Boolean);

  const buildCentroids = (() => {
    const allKeys = Object.keys(trainData);
    const vocab = new Set();
    allKeys.forEach((k) => trainData[k].forEach((t) => tokenize(t).forEach((w) => vocab.add(w))));
    const vocabArr = Array.from(vocab);
    const makeVector = (text) => {
      const tokens = tokenize(text);
      const vec = new Array(vocabArr.length).fill(0);
      tokens.forEach((t) => {
        const idx = vocabArr.indexOf(t);
        if (idx >= 0) vec[idx] += 1;
      });
      return vec;
    };

    const centroids = {};
    allKeys.forEach((k) => {
      const vectors = trainData[k].map((t) => makeVector(t));
      const sum = new Array(vocabArr.length).fill(0);
      vectors.forEach((v) => v.forEach((val, i) => (sum[i] += val)));
      const norm = Math.hypot(...sum) || 1;
      centroids[k] = sum.map((v) => v / norm);
    });
    return { vocab: vocabArr, centroids };
  })();

  const cosine = (a, b) => {
    const dot = a.reduce((s, v, i) => s + v * (b[i] || 0), 0);
    const na = Math.hypot(...a) || 1;
    const nb = Math.hypot(...b) || 1;
    return dot / (na * nb);
  };

  // remote model stub: optional endpoint in localStorage 'remote_ai_endpoint'
  const callRemoteModel = async (title, content) => {
    try {
      const endpoint = localStorage.getItem('remote_ai_endpoint');
      if (!endpoint) return null;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, content }),
      });
      if (!res.ok) return null;
      const json = await res.json();
      // expect { confidence: 0-1, tags: [], category }
      return json;
    } catch (e) {
      return null;
    }
  };

  const analyzeNote = useCallback((title = '', content = '', fallbackColor = '#ffffff', existingTags = [], options = {}) => {
    const source = `${title} ${content}`.toLowerCase();
    const keywordHits = Object.keys(keywordToTags).filter((keyword) => source.includes(keyword));

    let category = 'General';
    let summary = 'A calm note ready to revisit.';
    let priority = 'Medium';
    let color = fallbackColor;
    let pinned = false;
    let titleSuggestion = title.trim() || 'Fresh note';
    let contentSuggestion = content.trim() || 'Capture the next best action here.';

    if (/llm|prompt|agent|rag|vector|embedding|model|workflow|ai engineer|copilot|autogen|langchain|mcp|pipeline/i.test(source)) {
      category = 'AI Engineering';
      summary = 'A production-grade signal for systems, prompts, or product delivery.';
      priority = 'High';
      color = '#dce8ff';
      pinned = true;
      titleSuggestion = title.trim() || 'AI system note';
      contentSuggestion = content.trim() || 'Document architecture, prompt flow, or evaluation details.';
    } else if (/(meeting|deadline|launch|project|client|report|roadmap|stakeholder|team)/i.test(source)) {
      category = 'Work';
      summary = 'A focused artifact with clear momentum.';
      priority = 'High';
      color = '#f7d7d7';
      pinned = true;
    } else if (/(travel|family|grocery|birthday|party|movie|meal)/i.test(source)) {
      category = 'Personal';
      summary = 'Practical and worth keeping close by.';
      priority = 'Medium';
      color = '#d9f4dd';
    } else if (/(idea|design|research|prototype|vision|brainstorm|experiment)/i.test(source)) {
      category = 'Ideas';
      summary = 'A thoughtful spark for later iteration.';
      priority = 'Low';
      color = '#ffe0e8';
    } else if (/(remind|call|today|tomorrow|review|follow up|follow-up)/i.test(source)) {
      category = 'Tasks';
      summary = 'A neat follow-up for the day.';
      priority = 'High';
      color = '#f7e2b7';
    }

    const suggestedTags = keywordHits
      .flatMap((keyword) => keywordToTags[keyword] || [])
      .map(normalizeTag)
      .filter(Boolean);

    // classifier score: cosine similarity to 'ai' centroid vs others
    const { vocab, centroids } = buildCentroids;
    const makeVector = (text) => {
      const tokens = tokenize(text);
      const vec = new Array(vocab.length).fill(0);
      tokens.forEach((t) => {
        const idx = vocab.indexOf(t);
        if (idx >= 0) vec[idx] += 1;
      });
      return vec;
    };

    const v = makeVector(source);
    const scores = Object.keys(centroids).reduce((acc, k) => {
      acc[k] = cosine(v, centroids[k]);
      return acc;
    }, {});

    const aiScore = scores.ai || 0;
    const otherMax = Math.max(...Object.keys(scores).filter((k) => k !== 'ai').map((k) => scores[k] || 0), 0);
    const classifierScore = Math.max(0, (aiScore - otherMax + 1) / 2); // normalize into 0..1

    // combine heuristic keyword boost with classifier (80% classifier, 20% keyword boost)
    const keywordBoost = Math.min(0.98, 0.05 * keywordHits.length);
    const combined = Math.min(0.98, 0.2 * keywordBoost + 0.8 * classifierScore);
    const confidence = Math.round(combined * 100);

    const tags = Array.from(new Set([...normalizeTags(existingTags), ...suggestedTags])).slice(0, 6);

    const explanation = {
      keywords: keywordHits,
      classifierScore: Math.round(classifierScore * 100),
      heuristicBoost: Math.round(keywordBoost * 100),
      final: confidence,
      model: options.useRemote ? 'remote' : 'local',
    };

    return {
      title: titleSuggestion.replace(/\b\w/g, (match) => match.toUpperCase()),
      content: contentSuggestion.trim().replace(/\s+/g, ' '),
      category,
      summary,
      priority,
      color,
      pinned,
      confidence,
      tags,
      explanation,
    };
  }, []);

  return { analyzeNote, normalizeTags };
}
