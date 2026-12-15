import React from 'react';
import { tokenizePassiveText } from '../lib/passive-format';

/**
 * Safe React rich-text renderer for passive rules: bolds and subtly highlights
 * percentages, stat modifiers, durations, caps, stats, and trigger keywords
 * without ever using dangerouslySetInnerHTML.
 */
export default function PassiveText({ text }: { text: string }) {
  const tokens = tokenizePassiveText(text);
  return (
    <>
      {tokens.map((token, idx) =>
        token.kind === 'plain' ? (
          <React.Fragment key={idx}>{token.text}</React.Fragment>
        ) : (
          <strong key={idx} className={`rs-pt rs-pt-${token.kind}`}>
            {token.text}
          </strong>
        ),
      )}
    </>
  );
}
