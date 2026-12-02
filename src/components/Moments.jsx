import { PHOTOS, MOMENTS } from '../lib/assets';
import { Tilt } from './ui';

// A mosaic of real community photos.
export function CommunityMoments({ count = 6, title = 'Community moments' }) {
  const list = MOMENTS.slice(0, count);
  return (
    <section aria-label={title}>
      <div className="section-title"><h2>{title}</h2></div>
      <div className="moments">
        {list.map(([k, cap], i) => (
          <figure key={k} className={`moment m${i % 6}`}>
            <img src={PHOTOS[k]} alt={cap} loading="lazy" />
            <figcaption>{cap}</figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}

// A slim strip of three photos under a page title.
export function PhotoStrip({ keys = ['chat', 'circle', 'hands'] }) {
  return (
    <div className="photo-strip" aria-hidden="true">
      {keys.map((k) => <img key={k} src={PHOTOS[k]} alt="" loading="lazy" />)}
    </div>
  );
}
