function AIInsightsPanel({ notes = [] }) {
  const aiEngineeringCount = notes.filter((note) => note.category === 'AI Engineering').length;
  const pinnedCount = notes.filter((note) => note.pinned).length;
  const tagCount = new Set(notes.flatMap((note) => note.tags || [])).size;
  const highPriorityCount = notes.filter((note) => note.priority === 'High').length;

  const cards = [
    { label: 'Total notes', value: notes.length },
    { label: 'Pinned', value: pinnedCount },
    { label: 'AI engineering', value: aiEngineeringCount },
    { label: 'Tags', value: tagCount },
    { label: 'High priority', value: highPriorityCount },
  ];

  return (
    <section className="insight-panel" aria-label="AI intelligence overview">
      <div className="insight-panel__header">
        <div>
          <p className="insight-panel__eyebrow">AI engineering command center</p>
          <h3>Operational intelligence at a glance</h3>
        </div>
        <span className="insight-panel__badge">Live reasoning</span>
      </div>
      <div className="insight-grid">
        {cards.map((card) => (
          <div key={card.label} className="insight-card">
            <span className="insight-card__value">{card.value}</span>
            <span className="insight-card__label">{card.label}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

export default AIInsightsPanel;
