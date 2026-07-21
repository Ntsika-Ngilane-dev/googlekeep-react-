import { useEffect, useMemo, useState } from 'react';
import AIInsightsPanel from './components/AIInsightsPanel';
import { useSmartAssistant } from './hooks/useSmartAssistant';

const palette = ['#fef7a2', '#f7d7d7', '#dce8ff', '#d9f4dd', '#e7d8ff', '#ffe0e8'];
const colorWheelColors = ['#fef7a2', '#f7d7d7', '#dce8ff', '#d9f4dd', '#e7d8ff', '#ffe0e8', '#f7e2b7', '#dcefd8', '#dfe7ff', '#f7d8c8', '#e8f0fe', '#f1f3f4'];

const polishText = (text) => {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return '';

  const sentence = cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
  return sentence.endsWith('.') ? sentence : `${sentence}.`;
};

const buildAssistantSuggestion = (title, content, fallbackColor, existingTags = []) => {
  const words = `${title || content}`.trim().split(/\s+/).filter(Boolean);
  const inferredTitle = words.slice(0, 6).join(' ');

  const suggestion = {
    title: inferredTitle ? inferredTitle.replace(/\b\w/g, (match) => match.toUpperCase()) : 'Fresh note',
    content: polishText(content || title),
  };

  return suggestion;
};

const createNote = (overrides = {}) => ({
  id: Date.now() + Math.random(),
  title: 'Untitled note',
  content: 'Write something useful here...',
  color: palette[0],
  pinned: false,
  reminder: '',
  category: 'General',
  summary: 'A calm note ready to revisit.',
  priority: 'Medium',
  createdAt: new Date().toISOString(),
  ...overrides,
});

const defaultNotes = [
  createNote({
    title: 'Welcome to the studio',
    content: 'Create a note, polish it, and keep your best ideas tidy.',
    color: '#fef7a2',
    pinned: true,
    category: 'Ideas',
    summary: 'A thoughtful spark for later.',
    priority: 'Low',
    tags: ['idea', 'design'],
    confidence: 82,
  }),
  createNote({
    title: 'Planning sprint',
    content: 'Review weekly goals before the stand-up.',
    color: '#dce8ff',
    category: 'Work',
    summary: 'A focused task with clear momentum.',
    pinned: true,
    priority: 'High',
    tags: ['ai', 'workflow'],
    confidence: 91,
  }),
];

function App() {
  const { analyzeNote, normalizeTags } = useSmartAssistant();
  const [notes, setNotes] = useState(() => {
    try {
      const saved = localStorage.getItem('keep-clone-notes');
      return saved ? JSON.parse(saved) : defaultNotes;
    } catch {
      return defaultNotes;
    }
  });
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [color, setColor] = useState(palette[0]);
  const [priority, setPriority] = useState('Medium');
  const [reminder, setReminder] = useState('');
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [tagFilter, setTagFilter] = useState('All');
  const [sortMode, setSortMode] = useState('priority');
  const [composerTags, setComposerTags] = useState([]);
  const [tagDraft, setTagDraft] = useState('');
  const [assistantMessage, setAssistantMessage] = useState('AI assistance is ready.');
  const [useRemoteModel, setUseRemoteModel] = useState(false);
  const [darkMode, setDarkMode] = useState(() => {
    try {
      return localStorage.getItem('keep-clone-dark') === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    localStorage.setItem('keep-clone-notes', JSON.stringify(notes));
  }, [notes]);

  useEffect(() => {
    localStorage.setItem('keep-clone-dark', darkMode.toString());
  }, [darkMode]);

  const filteredNotes = useMemo(() => {
    const query = search.trim().toLowerCase();

    return notes.filter((note) => {
      const matchesQuery = !query || `${note.title} ${note.content} ${note.category} ${note.reminder} ${note.tags.join(' ')}`.toLowerCase().includes(query);
      const matchesPriority = priorityFilter === 'All' || note.priority === priorityFilter;
      const matchesTag = tagFilter === 'All' || note.tags.includes(tagFilter);
      return matchesQuery && matchesPriority && matchesTag;
    });
  }, [notes, search, priorityFilter, tagFilter]);

  const sortedNotes = useMemo(() => {
    const priorityRank = { High: 0, Medium: 1, Low: 2 };
    return [...filteredNotes].sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      if (sortMode === 'priority') {
        const priorityDiff = priorityRank[a.priority] - priorityRank[b.priority];
        if (priorityDiff !== 0) return priorityDiff;
      }
      if (sortMode === 'confidence') {
        return (b.confidence || 0) - (a.confidence || 0);
      }
      if (sortMode === 'tag') {
        const tagDiff = (b.tags?.length || 0) - (a.tags?.length || 0);
        if (tagDiff !== 0) return tagDiff;
      }
      return new Date(b.createdAt) - new Date(a.createdAt);
    });
  }, [filteredNotes, sortMode]);

  const pinnedNotes = sortedNotes.filter((note) => note.pinned);
  const regularNotes = sortedNotes.filter((note) => !note.pinned);
  const tagOptions = useMemo(() => Array.from(new Set(notes.flatMap((note) => note.tags || []))).sort(), [notes]);

  const applySmartAssist = () => {
    if (!title.trim() && !content.trim()) return;
    const suggestion = analyzeNote(title, content, color, composerTags, { useRemote: useRemoteModel });
    setTitle(suggestion.title);
    setContent(suggestion.content);
    setColor(suggestion.color);
    setAssistantMessage(`${suggestion.category} • ${suggestion.summary} • ${suggestion.confidence}% confidence`);
  };

  const addNote = (event) => {
    event.preventDefault();
    if (!title.trim() && !content.trim()) return;

    const suggestion = analyzeNote(title, content, color, composerTags);
    const nextNote = createNote({
      title: title.trim() || suggestion.title,
      content: content.trim() ? suggestion.content : 'Write something useful here...',
      color: suggestion.color,
      reminder,
      category: suggestion.category,
      summary: suggestion.summary,
      pinned: suggestion.pinned,
      priority: priority || suggestion.priority,
      tags: suggestion.tags,
      confidence: suggestion.confidence,
    });

    setNotes((current) => [nextNote, ...current]);
    setTitle('');
    setContent('');
    setReminder('');
    setColor(palette[0]);
    setPriority('Medium');
    setComposerTags([]);
    setTagDraft('');
    setAssistantMessage(`${suggestion.category} • ${suggestion.summary} • ${suggestion.confidence}% confidence`);
  };

  const deleteNote = (id) => {
    setNotes((current) => current.filter((note) => note.id !== id));
  };

  const togglePin = (id) => {
    setNotes((current) => current.map((note) => (note.id === id ? { ...note, pinned: !note.pinned } : note)));
  };

  const enhanceNote = (id) => {
    setNotes((current) =>
      current.map((note) => {
        if (note.id !== id) return note;

        const suggestion = analyzeNote(note.title, note.content, note.color, note.tags || []);
        return {
          ...note,
          ...suggestion,
          pinned: note.pinned || suggestion.pinned,
          reminder: note.reminder,
          tags: suggestion.tags,
          confidence: suggestion.confidence,
        };
      })
    );
  };

  const updatePriority = (id, nextPriority) => {
    setNotes((current) => current.map((note) => (note.id === id ? { ...note, priority: nextPriority } : note)));
  };

  const updateTags = (id, nextTags) => {
    setNotes((current) => current.map((note) => (note.id === id ? { ...note, tags: normalizeTags(nextTags) } : note)));
  };

  const addComposerTag = (raw) => {
    const next = normalizeTags(raw);
    if (!next.length) return;
    setComposerTags((cur) => Array.from(new Set([...cur, ...next])));
  };

  const removeComposerTag = (tag) => {
    setComposerTags((cur) => cur.filter((t) => t !== tag));
  };

  const handleTagKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (tagDraft.trim()) {
        addComposerTag(tagDraft);
        setTagDraft('');
      }
    } else if (e.key === 'Backspace' && !tagDraft) {
      setComposerTags((cur) => cur.slice(0, -1));
    }
  };

  const handleTagDraftChange = (e) => {
    const value = e.target.value;
    const parts = value.split(',').map((part) => part.trim()).filter(Boolean);

    if (value.includes(',') && parts.length > 0) {
      const [nextTag, ...rest] = parts;
      if (nextTag) {
        addComposerTag(nextTag);
      }
      setTagDraft(rest.join(' '));
      return;
    }

    setTagDraft(value);
  };

  return (
    <div className={`app-shell ${darkMode ? 'dark' : ''}`}>
      <header className="topbar">
        <div className="brand-block">
          <div className="brand-icon">✦</div>
          <div>
            <h1>Google Keep</h1>
            <p>Quiet, polished notes for everyday thinking.</p>
          </div>
        </div>

        <div className="topbar-actions">
          <label className="search-box">
            <span>🔎</span>
            <input
              type="text"
              placeholder="Search notes"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <select className="mini-select" value={priorityFilter} onChange={(event) => setPriorityFilter(event.target.value)}>
            <option value="All">All priorities</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>
          <select className="mini-select" value={sortMode} onChange={(event) => setSortMode(event.target.value)}>
            <option value="priority">Priority</option>
            <option value="recent">Recent</option>
            <option value="confidence">AI confidence</option>
            <option value="tag">Tag density</option>
          </select>
          <select className="mini-select" value={tagFilter} onChange={(event) => setTagFilter(event.target.value)}>
            <option value="All">All tags</option>
            {tagOptions.map((tag) => (
              <option key={tag} value={tag}>
                {tag}
              </option>
            ))}
          </select>
          <button className="icon-button" onClick={() => setDarkMode((value) => !value)} type="button">
            {darkMode ? '☀️' : '🌙'}
          </button>
          <label style={{display: 'flex', alignItems: 'center', gap: 8}}>
            <input type="checkbox" checked={useRemoteModel} onChange={(e) => setUseRemoteModel(e.target.checked)} />
            <span style={{fontSize: 12}}>Use remote model</span>
          </label>
        </div>
      </header>

      <main>
        <form className="composer" onSubmit={addNote}>
          <div className="composer-heading">
            <span className="assistant-pill">✨ Smart assist</span>
            <span className="assistant-text">{assistantMessage}</span>
          </div>

          <input
            className="composer-title"
            type="text"
            placeholder="Take a note..."
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
          <textarea
            className="composer-text"
            placeholder="What would you like to remember?"
            value={content}
            onChange={(event) => setContent(event.target.value)}
          />

          <div className="composer-footer">
            <div className="color-picker-panel">
              <span className="color-picker-label">Note color</span>
              <div className="palette-row">
                {colorWheelColors.map((swatch) => (
                  <button
                    key={swatch}
                    type="button"
                    className={`swatch ${color === swatch ? 'active' : ''}`}
                    style={{ backgroundColor: swatch }}
                    onClick={() => setColor(swatch)}
                    aria-label={`Choose ${swatch} color`}
                  />
                ))}
              </div>
              <input
                type="color"
                value={color}
                onChange={(event) => setColor(event.target.value)}
                className="color-input"
                aria-label="Pick a note color"
              />
            </div>

            <div className="composer-actions">
              <button className="ghost-button" type="button" onClick={applySmartAssist}>
                ✨ Polish
              </button>
              <div className="tag-input">
                <div className="composer-tags">
                  {composerTags.map((t) => (
                    <span key={t} className="composer-tag">
                      {t}
                      <button type="button" className="composer-tag-remove" onClick={() => removeComposerTag(t)} aria-label={`Remove ${t}`}>
                        ×
                      </button>
                    </span>
                  ))}
                  <input
                    className="composer-tag-input"
                    type="text"
                    value={tagDraft}
                    onChange={handleTagDraftChange}
                    onKeyDown={handleTagKeyDown}
                    onBlur={() => {
                      if (tagDraft.trim()) {
                        addComposerTag(tagDraft);
                        setTagDraft('');
                      }
                    }}
                    placeholder="Add tags (comma or Enter)"
                  />
                </div>
              </div>
              <label className="reminder-input">
                <span>⏰</span>
                <input type="datetime-local" value={reminder} onChange={(event) => setReminder(event.target.value)} />
              </label>
              <label className="priority-select">
                <span>★</span>
                <select value={priority} onChange={(event) => setPriority(event.target.value)}>
                  <option value="High">High importance</option>
                  <option value="Medium">Medium importance</option>
                  <option value="Low">Low importance</option>
                </select>
              </label>
            </div>

            <button className="submit-button" type="submit">
              Add note
            </button>
          </div>
        </form>

        <section className="notes-section">
          <AIInsightsPanel notes={notes} />
          <div className="notes-summary">
            <div>
              <h2>{filteredNotes.length} note{filteredNotes.length === 1 ? '' : 's'}</h2>
              <p>Clean notes with gentle guidance and smart organization.</p>
            </div>
          </div>

          {pinnedNotes.length > 0 && (
            <div className="notes-group">
              <h3>Pinned</h3>
              <div className="notes-grid">
                {pinnedNotes.map((note) => (
                  <article key={note.id} className="note-card" style={{ backgroundColor: note.color }}>
                    <div className="note-top">
                      <h4>{note.title}</h4>
                      <div className="card-actions">
                        <button type="button" onClick={() => enhanceNote(note.id)} aria-label="Enhance note">
                          ✨
                        </button>
                        <button type="button" onClick={() => togglePin(note.id)} aria-label="Pin note">
                          📌
                        </button>
                        <button type="button" onClick={() => deleteNote(note.id)} aria-label="Delete note">
                          🗑️
                        </button>
                      </div>
                    </div>
                    <p>{note.content}</p>
                    <div className="note-meta">
                      <span className="category-chip">{note.category}</span>
                      <span className={`priority-chip priority-${note.priority.toLowerCase()}`}>{note.priority}</span>
                      {note.summary && <span className="summary-chip">{note.summary}</span>}
                      <span className="confidence-chip">AI {note.confidence}%</span>
                    </div>
                    {note.explanation && (
                      <div className="explain-block">
                        <div className="explain-keywords">Keywords: {note.explanation.keywords.join(', ') || '—'}</div>
                        <div className="explain-scores">Classifier: {note.explanation.classifierScore}% • Heuristic: {note.explanation.heuristicBoost}%</div>
                      </div>
                    )}
                    <div className="tag-row">
                      {note.tags?.map((tag) => (
                        <span key={tag} className="tag-chip">
                          #{tag}
                        </span>
                      ))}
                    </div>
                    <input
                      className="tag-editor"
                      type="text"
                      value={note.tags?.join(', ') || ''}
                      onChange={(event) => updateTags(note.id, event.target.value)}
                      placeholder="Tags separated by commas"
                    />
                    {note.reminder && <span className="reminder-pill">⏰ {new Date(note.reminder).toLocaleString()}</span>}
                    <div className="priority-row">
                      {['High', 'Medium', 'Low'].map((level) => (
                        <button
                          key={level}
                          type="button"
                          className={`priority-choice ${note.priority === level ? 'selected' : ''}`}
                          onClick={() => updatePriority(note.id, level)}
                        >
                          {level}
                        </button>
                      ))}
                    </div>
                  </article>
                ))}
              </div>
            </div>
          )}

          <div className="notes-group">
            <h3>All notes</h3>
            <div className="notes-grid">
              {regularNotes.map((note) => (
                <article key={note.id} className="note-card" style={{ backgroundColor: note.color }}>
                  <div className="note-top">
                    <h4>{note.title}</h4>
                    <div className="card-actions">
                      <button type="button" onClick={() => enhanceNote(note.id)} aria-label="Enhance note">
                        ✨
                      </button>
                      <button type="button" onClick={() => togglePin(note.id)} aria-label="Pin note">
                        📌
                      </button>
                      <button type="button" onClick={() => deleteNote(note.id)} aria-label="Delete note">
                        🗑️
                      </button>
                    </div>
                  </div>
                  <p>{note.content}</p>
                  <div className="note-meta">
                    <span className="category-chip">{note.category}</span>
                    <span className={`priority-chip priority-${note.priority.toLowerCase()}`}>{note.priority}</span>
                    {note.summary && <span className="summary-chip">{note.summary}</span>}
                    <span className="confidence-chip">AI {note.confidence}%</span>
                  </div>
                  {note.explanation && (
                    <div className="explain-block">
                      <div className="explain-keywords">Keywords: {note.explanation.keywords.join(', ') || '—'}</div>
                      <div className="explain-scores">Classifier: {note.explanation.classifierScore}% • Heuristic: {note.explanation.heuristicBoost}%</div>
                    </div>
                  )}
                  <div className="tag-row">
                    {note.tags?.map((tag) => (
                      <span key={tag} className="tag-chip">
                        #{tag}
                      </span>
                    ))}
                  </div>
                  <input
                    className="tag-editor"
                    type="text"
                    value={note.tags?.join(', ') || ''}
                    onChange={(event) => updateTags(note.id, event.target.value)}
                    placeholder="Tags separated by commas"
                  />
                  {note.reminder && <span className="reminder-pill">⏰ {new Date(note.reminder).toLocaleString()}</span>}
                </article>
              ))}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

export default App;
