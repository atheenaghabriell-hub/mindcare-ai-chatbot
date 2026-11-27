import React, { useEffect } from 'react';

interface EmergencyResourcesModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface HotlineResource {
  name: string;
  contact: string;
  href?: string;
  details: string;
}

interface RegionGroup {
  region: string;
  resources: HotlineResource[];
}

const CRISIS_REGIONS: RegionGroup[] = [
  {
    region: 'United States & Canada',
    resources: [
      {
        name: '988 Suicide & Crisis Lifeline',
        contact: 'Call or text 988',
        href: 'tel:988',
        details: 'Free, confidential, 24/7 support in English and Spanish.',
      },
      {
        name: 'Crisis Text Line',
        contact: 'Text HOME to 741741 (US/CA)',
        href: 'sms:741741',
        details: '24/7 text-based crisis support with a trained crisis counselor.',
      },
    ],
  },
  {
    region: 'Philippines',
    resources: [
      {
        name: 'NCMH Crisis Hotline (DOH)',
        contact: '1553 (Luzon) / 0917-899-8727 / 0966-351-4518',
        href: 'tel:1553',
        details: '24/7 toll-free crisis counseling from the National Center for Mental Health.',
      },
      {
        name: 'Hopeline Philippines',
        contact: '(02) 8804-4673 / 0917-558-4673',
        href: 'tel:+63288044673',
        details: '24/7 emotional crisis and suicide prevention hotline.',
      },
    ],
  },
  {
    region: 'United Kingdom & Europe',
    resources: [
      {
        name: 'NHS 111 Mental Health Services (UK)',
        contact: 'Call 111',
        href: 'tel:111',
        details: '24/7 urgent mental health support across the UK.',
      },
      {
        name: 'Samaritans (UK & Ireland)',
        contact: 'Call 116 123',
        href: 'tel:116123',
        details: 'Free, confidential 24/7 listening support.',
      },
    ],
  },
  {
    region: 'Australia & New Zealand',
    resources: [
      {
        name: 'Lifeline Australia',
        contact: 'Call 13 11 14',
        href: 'tel:131114',
        details: '24/7 crisis support and suicide prevention services.',
      },
      {
        name: '1737 Need to Talk? (New Zealand)',
        contact: 'Call or text 1737',
        href: 'tel:1737',
        details: 'Free 24/7 support from a trained counselor.',
      },
    ],
  },
];

export const EmergencyResourcesModal: React.FC<EmergencyResourcesModalProps> = ({
  isOpen,
  onClose,
}) => {
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="mc-modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="mc-modal-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="emergency-resources-title"
      >
        <div className="mc-modal-header">
          <div>
            <span className="mc-emergency-pill">24/7 Crisis Support</span>
            <h2 className="h4 mb-0 mt-2" id="emergency-resources-title">
              Emergency Mental Health Resources &amp; Crisis Hotlines
            </h2>
          </div>
          <button
            type="button"
            className="mc-modal-close"
            onClick={onClose}
            aria-label="Close emergency resources"
          >
            ✕
          </button>
        </div>

        <div className="mc-modal-body">
          <div className="mc-emergency-callout mb-4" role="alert">
            <strong>If you are in immediate physical danger:</strong>
            <p className="mb-0 mt-1">
              Call your local emergency number immediately (such as <strong>911</strong>,{' '}
              <strong>999</strong>, or <strong>112</strong>) or go to the nearest hospital
              emergency department. MindCare cannot monitor emergencies or dispatch help.
            </p>
          </div>

          <div className="row g-3 mb-4">
            {CRISIS_REGIONS.map((group) => (
              <div key={group.region} className="col-md-6">
                <section className="mc-hotline-card h-100">
                  <h3 className="h6 fw-bold text-body mb-3">{group.region}</h3>
                  <div className="d-flex flex-column gap-3">
                    {group.resources.map((item) => (
                      <div key={item.name} className="mc-hotline-item">
                        <div className="fw-semibold text-body">{item.name}</div>
                        {item.href ? (
                          <a className="mc-hotline-link" href={item.href}>
                            {item.contact}
                          </a>
                        ) : (
                          <div className="mc-hotline-link">{item.contact}</div>
                        )}
                        <p className="small text-secondary mb-0 mt-1">{item.details}</p>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            ))}
          </div>

          <section className="mc-international-box">
            <h3 className="h6 fw-bold mb-1">Outside these regions?</h3>
            <p className="small text-secondary mb-2">
              Find free, confidential crisis lines and support services in over 130 countries:
            </p>
            <div className="d-flex flex-wrap gap-3">
              <a
                href="https://findahelpline.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="fw-semibold"
              >
                Find A Helpline (findahelpline.com) ↗
              </a>
              <a
                href="https://www.befrienders.org/"
                target="_blank"
                rel="noopener noreferrer"
                className="fw-semibold"
              >
                Befrienders Worldwide (befrienders.org) ↗
              </a>
            </div>
          </section>
        </div>

        <div className="mc-modal-footer">
          <span className="small text-secondary">
            Confidential support is available right now. You do not have to carry this alone.
          </span>
          <button type="button" className="secondary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
