import React, { useState } from 'react';
import type { Snippet, SectionCode } from '../types';

interface SnippetFormProps {
  initialSnippet?: Snippet;
  onSave: (snippetData: Partial<Snippet>) => Promise<void> | void;
  onCancel: () => void;
  onDelete?: (id: string) => Promise<void> | void;
}

export const SnippetForm: React.FC<SnippetFormProps> = ({
  initialSnippet,
  onSave,
  onCancel,
  onDelete,
}) => {
  const isEditing = Boolean(initialSnippet);

  const [section, setSection] = useState<SectionCode>(
    initialSnippet?.section || 'S'
  );
  const [label, setLabel] = useState(initialSnippet?.label || '');
  const [content, setContent] = useState(initialSnippet?.content || '');
  const [active, setActive] = useState(initialSnippet?.active ?? true);
  const [sortOrder, setSortOrder] = useState(initialSnippet?.sort_order ?? 0);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim()) {
      setError('Snippet label is required.');
      return;
    }
    if (!content.trim()) {
      setError('Snippet content is required.');
      return;
    }

    onSave({
      ...(initialSnippet ? { id: initialSnippet.id } : {}),
      section,
      label: label.trim(),
      content: content.trim(),
      active,
      sort_order: Number(sortOrder),
    });
  };

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">SessionScribe</p>
          <h1>{isEditing ? 'Edit snippet' : 'New snippet'}</h1>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="card form-card stack">
        {error && <div className="message error">{error}</div>}

        <div className="field">
          <label htmlFor="id_section">Section</label>
          <select
            id="id_section"
            value={section}
            onChange={(e) => setSection(e.target.value as SectionCode)}
          >
            <option value="S">S — Subjective</option>
            <option value="O">O — Objective</option>
            <option value="A">A — Assessment</option>
            <option value="P">P — Plan</option>
          </select>
        </div>

        <div className="field">
          <label htmlFor="id_label">Label</label>
          <input
            id="id_label"
            type="text"
            required
            placeholder="e.g. Reports improvement"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
          />
        </div>

        <div className="field">
          <label htmlFor="id_content">Content</label>
          <textarea
            id="id_content"
            rows={4}
            required
            placeholder="Narrative sentence to insert"
            value={content}
            onChange={(e) => setContent(e.target.value)}
          />
        </div>

        <div className="field">
          <label htmlFor="id_sort_order">Sort order</label>
          <input
            id="id_sort_order"
            type="number"
            value={sortOrder}
            onChange={(e) => setSortOrder(Number(e.target.value))}
          />
        </div>

        <div className="field checkbox-field-wrap">
          <div className="checkbox-field">
            <input
              id="id_active"
              type="checkbox"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
            />
            <label htmlFor="id_active">Active (available in note editor)</label>
          </div>
        </div>

        <div className="actions">
          <button className="button primary" type="submit">
            Save
          </button>
          <button
            className="button secondary"
            type="button"
            onClick={onCancel}
          >
            Cancel
          </button>
          {isEditing && onDelete && initialSnippet && !confirmingDelete && (
            <button
              className="button danger"
              type="button"
              style={{ marginLeft: 'auto' }}
              onClick={() => setConfirmingDelete(true)}
            >
              Delete
            </button>
          )}
          {isEditing && onDelete && initialSnippet && confirmingDelete && (
            <div className="actions" style={{ marginLeft: 'auto' }}>
              <button
                className="button danger"
                type="button"
                onClick={() => onDelete(initialSnippet.id)}
              >
                Confirm delete
              </button>
              <button
                className="button secondary"
                type="button"
                onClick={() => setConfirmingDelete(false)}
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </form>
    </>
  );
};
