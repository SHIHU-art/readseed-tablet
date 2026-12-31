import { useEffect, useState } from 'react';
import { getAssetObjectUrl } from '../services/db';
import { StorySceneArt } from './StorySceneArt';
import { AVAILABLE_HD_ART } from '../data/hdArtManifest';
import { publicAssetUrl } from '../utils/publicUrl';
import type { SceneVisualSpec } from '../types/models';

interface AssetImageProps {
  bookId: string;
  assetPath: string;
  alt: string;
  sceneVisual?: SceneVisualSpec;
  className?: string;
}

export function AssetImage({ bookId, assetPath, alt, sceneVisual, className }: AssetImageProps) {
  const isDirectUrl = assetPath.startsWith('/') || assetPath.startsWith('http');
  const shouldTryDirectImg = isDirectUrl && (AVAILABLE_HD_ART.has(assetPath) || !sceneVisual);
  const resolvedDirectUrl = shouldTryDirectImg ? publicAssetUrl(assetPath) : null;

  const [src, setSrc] = useState<string | null>(resolvedDirectUrl);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
    if (isDirectUrl) {
      setSrc(resolvedDirectUrl);
      return;
    }
    let cancelled = false;
    setSrc(null);
    void getAssetObjectUrl(bookId, assetPath).then((url) => {
      if (!cancelled) {
        setSrc(url);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [bookId, assetPath, isDirectUrl, resolvedDirectUrl]);

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={alt}
        className={className}
        draggable={false}
        onError={() => setFailed(true)}
      />
    );
  }

  if (sceneVisual) {
    return <StorySceneArt spec={sceneVisual} title={alt} className={className} />;
  }

  return (
    <div
      className={className}
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#efe7d8',
        color: '#7e8f86',
        fontWeight: 700,
        fontSize: 14,
      }}
    >
      {alt}
    </div>
  );
}
