import React from 'react';
import { Snippet, SectionCode } from '../types';

interface SnippetListProps {
  snippets: Snippet[];
  onNavigate: (view: string, params?: Record<string, string>) => void;
}

export const SnippetList: React.FC<SnippetListProps> = ({
  snippets,
  onNavigate,
}) => {
  const sections: { code: SectionCode; name: string }[] = [
    { code: 'S', name: 'Subjective' },
    { code: 'O', name: 'Objective' },
    { code: 'A', name: 'Assessment' },
    { code: 'P', name: 'Plan' },
  ];

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">Reusable language</p>
          <h1>Snippets</h1>
        </div>
        <button
          className="button primary"
          onClick={() => onNavigate('snippet-new')}
        >
          Add snippet
        </button>
      </div>

      <div className="snippet-sections">
        {sections.map((section) => {
          const sectionSnippets = snippets
            .filter((s) => s.section === section.code)
            .sort((a, b) => a.sort_order - b.sort_order || a.label.localeCompare(b.label));

          return (
            <section key={section.code} className="card snippet-section-list">
              <div className="snippet-section-heading">
                <span className="section-pill">{section.code}</span>
                <div>
                  <h2>{section.name}</h2>
                  <p className="hint">
                    {section.name} narrative snippets
                  </p>
                </div>
              </div>

              {sectionSnippets.length > 0 ? (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th style={{ width: '220px' }}>Label</th>
                        <th>Text</th>
                        <th style={{ width: '80px' }}></th>
                      </tr>
                    </thead>
                    <tbody>
                      {sectionSnippets.map((snippet) => (
                        <tr key={snippet.id}>
                          <td>
                            <strong>{snippet.label}</strong>
                            {!snippet.active && (
                              <span className="muted"> (inactive)</span>
                            )}
                          </td>
                          <td>{snippet.content}</td>
                          <td style={{ textAlign: 'right' }}>
                            <button
                              className="link-button"
                              style={{ cursor: 'pointer' }}
                              onClick={() =>
                                onNavigate('snippet-edit', {
                                  snippetId: snippet.id,
                                })
                              }
                            >
                              Edit
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="empty">
                  No {section.name.toLowerCase()} snippets yet.
                </p>
              )}
            </section>
          );
        })}
      </div>
    </>
  );
};
