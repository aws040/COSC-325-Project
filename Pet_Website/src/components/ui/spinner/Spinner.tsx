import * as React from 'react';
import type { CSSProperties } from 'react';

export type SpinnerSize = 'sm' | 'md' | 'lg';

export interface SpinnerProps {
  size?: SpinnerSize;
  label?: string;
  fullScreen?: boolean;
  className?: string;
}

const spinnerDimensions: Record<SpinnerSize, number> = {
  sm: 16,
  md: 24,
  lg: 40,
};

const hiddenLabel: CSSProperties = {
  position: 'absolute',
  width: 1,
  height: 1,
  padding: 0,
  margin: -1,
  overflow: 'hidden',
  clip: 'rect(0, 0, 0, 0)',
  whiteSpace: 'nowrap',
  border: 0,
};

export const Spinner = ({
  size = 'md',
  label = 'Loading...',
  fullScreen = false,
  className = '',
}: SpinnerProps) => {
  const dimension = spinnerDimensions[size];
  const content = React.createElement(
    'span',
    {
      className,
      role: 'status',
      'aria-live': 'polite',
      'aria-label': label,
      style: { display: 'inline-flex', alignItems: 'center' },
    },
    React.createElement(
      'svg',
      {
        width: dimension,
        height: dimension,
        viewBox: '0 0 24 24',
        fill: 'none',
        'aria-hidden': 'true',
        focusable: 'false',
      },
      React.createElement('circle', {
        cx: 12,
        cy: 12,
        r: 9,
        stroke: 'currentColor',
        strokeWidth: 3,
        opacity: 0.25,
      }),
      React.createElement(
        'g',
        null,
        React.createElement('path', {
          d: 'M21 12a9 9 0 0 0-9-9',
          stroke: 'currentColor',
          strokeWidth: 3,
          strokeLinecap: 'round',
        }),
        React.createElement('animateTransform', {
          attributeName: 'transform',
          type: 'rotate',
          from: '0 12 12',
          to: '360 12 12',
          dur: '0.8s',
          repeatCount: 'indefinite',
        }),
      ),
    ),
    label ? React.createElement('span', { style: hiddenLabel }, label) : null,
  );

  if (fullScreen) {
    return React.createElement(
      'div',
      {
        style: {
          position: 'fixed',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: 'rgba(255, 255, 255, 0.75)',
          zIndex: 1000,
        },
      },
      content,
    );
  }

  return content;
};