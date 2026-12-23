'use client';

import React from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import type { FaqItem } from '@/lib/blogApi';

interface FaqListEditorProps {
  faqs: FaqItem[];
  onChange: (next: FaqItem[]) => void;
  title?: string;
  helperText?: string;
}

export function FaqListEditor({
  faqs,
  onChange,
  title = 'Page FAQs (also outputs FAQPage JSON-LD)',
  helperText = 'Write your own helpful answers. Empty questions are ignored on save.',
}: FaqListEditorProps) {
  const handleUpdate = (idx: number, field: 'q' | 'a', value: string) => {
    const next = faqs.map((item, i) => (i === idx ? { ...item, [field]: value } : item));
    onChange(next);
  };

  const handleAdd = () => {
    onChange([...faqs, { q: '', a: '' }]);
  };

  const handleRemove = (idx: number) => {
    onChange(faqs.filter((_, i) => i !== idx));
  };

  const handleMove = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= faqs.length) return;
    const next = [...faqs];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    onChange(next);
  };

  return (
    <div className="admin-faq-box">
      <div className="admin-faq-header">
        <div>
          <h3>
            {title} <span className="admin-faq-count">({faqs.length})</span>
          </h3>
          <p>{helperText}</p>
        </div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={handleAdd}>
          <Plus size={13} /> Add FAQ
        </button>
      </div>

      {faqs.length === 0 ? (
        <div className="admin-faq-empty">
          No FAQs configured yet. Click &ldquo;Add FAQ&rdquo; to write your own Q&amp;A items.
        </div>
      ) : (
        <div className="admin-faq-rows">
          {faqs.map((faq, idx) => (
            <div key={idx} className="admin-faq-row">
              <div className="admin-faq-row-head">
                <span className="admin-faq-num">Q{idx + 1}</span>
                <div className="admin-faq-row-actions">
                  <button
                    type="button"
                    title="Move up"
                    disabled={idx === 0}
                    onClick={() => handleMove(idx, -1)}
                  >
                    <ArrowUp size={13} />
                  </button>
                  <button
                    type="button"
                    title="Move down"
                    disabled={idx === faqs.length - 1}
                    onClick={() => handleMove(idx, 1)}
                  >
                    <ArrowDown size={13} />
                  </button>
                  <button
                    type="button"
                    title="Delete FAQ"
                    className="danger"
                    onClick={() => handleRemove(idx)}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>

              <input
                type="text"
                value={faq.q}
                onChange={(e) => handleUpdate(idx, 'q', e.target.value)}
                placeholder="Question (e.g. How do I convert a PNG logo to SVG?)"
              />
              <textarea
                rows={2}
                value={faq.a}
                onChange={(e) => handleUpdate(idx, 'a', e.target.value)}
                placeholder="Write a clear, natural human answer..."
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
