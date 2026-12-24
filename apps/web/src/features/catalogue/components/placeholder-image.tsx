import { useEffect, useState } from 'react';

type PlaceholderImageProps = {
  src: string | null;
  alt: string;
  placeholderSrc: string;
  className?: string;
  loading?: 'lazy' | 'eager';
};

const getStateFromSrc = (src: string | null): 'loading' | 'empty' => {
  return src ? 'loading' : 'empty';
};

export const PlaceholderImage = ({
  src,
  alt,
  placeholderSrc,
  className,
  loading = 'lazy',
}: PlaceholderImageProps) => {
  const [state, setState] = useState<'loading' | 'loaded' | 'error' | 'empty'>(
    getStateFromSrc(src),
  );
  const [resolvedSrc, setResolvedSrc] = useState<string | null>(null);

  useEffect(() => {
    setState(getStateFromSrc(src));
    if (!src) {
      setResolvedSrc(null);
      return;
    }

    setResolvedSrc(src);
  }, [src]);

  const shouldRenderImage = Boolean(resolvedSrc) && state !== 'error';

  return (
    <span className={['placeholder-image', className ?? ''].filter(Boolean).join(' ')}>
      <img className="placeholder-image__fallback" src={placeholderSrc} alt="" aria-hidden="true" />
      {shouldRenderImage ? (
        <img
          className={['placeholder-image__image', state === 'loaded' ? 'is-loaded' : '']
            .filter(Boolean)
            .join(' ')}
          src={resolvedSrc ?? undefined}
          alt={alt}
          loading={loading}
          decoding="async"
          onLoad={() => setState('loaded')}
          onError={() => setState('error')}
        />
      ) : null}
    </span>
  );
};
