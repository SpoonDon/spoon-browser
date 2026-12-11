import React from 'react';
import { extractHost } from '../utils/navigation';

interface CleartextPageProps {
  targetUrl: string;
  onUpgradeHttps: () => void;
  onContinueHttp: () => void;
  onGoBack: () => void;
}

export const CleartextPage: React.FC<CleartextPageProps> = ({
  targetUrl,
  onUpgradeHttps,
  onContinueHttp,
  onGoBack
}) => {
  const host = extractHost(targetUrl) || targetUrl;

  return (
    <div className="spoon-cleartext">
      <div className="spoon-cleartext-inner">
        <div className="spoon-cleartext-icon" aria-hidden="true">
          &#9888;&#65039;
        </div>
        <h1>Not secure</h1>
        <div className="spoon-cleartext-host">{host}</div>
        <p>
          You are about to visit a site over plain HTTP. Anyone on your network can see or change
          what you send.
        </p>
        <button type="button" className="btn-primary" onClick={onUpgradeHttps}>
          Try HTTPS instead
        </button>
        <button type="button" className="btn-secondary" onClick={onContinueHttp}>
          Continue to HTTP
        </button>
        <button type="button" className="btn-tertiary" onClick={onGoBack}>
          Go back
        </button>
      </div>
    </div>
  );
};
