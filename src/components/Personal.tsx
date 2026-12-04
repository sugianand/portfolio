import { favorites, hobbies } from '../data'
import { Reveal } from './effects'
import { SectionHead } from './Sections'

// Add a photo by setting `src` (e.g. '/broll/court.jpg' in public/), sized for the grid.
// Frames without a `src` stay hidden, and the reel waits until at least one photo is in.
// `wide` is for landscape photos: the frame spans two columns, so the sides aren't cropped off.
type Frame = { caption: string; src?: string; alt?: string; wide?: boolean }
const frames: Frame[] = [
  { caption: 'ATV riding', src: '/broll/atv-riding.jpg', alt: 'First-person view from an ATV on a dirt trail, more ATVs parked by the woods ahead' },
  { caption: 'Hooping with the bois', src: '/broll/hooping.jpg', alt: 'Friends lining up a pickup basketball game on an outdoor court under a park hoop', wide: true },
  { caption: 'The bois', src: '/broll/the-bois.jpg', alt: 'Nine friends standing arm in arm in front of their ATVs, with mountains behind them', wide: true },
  { caption: 'Breakfast spread', src: '/broll/breakfast.jpg', alt: 'A table full of breakfast: a waffle with strawberries, eggs, sausages, tater tots, fruit bowls and coffee' },
  { caption: 'Milkshake run', src: '/broll/milkshakes.jpg', alt: 'Three milkshakes raised for a toast in a snack shop: one Oreo, two strawberry' },
  { caption: 'Chicken sandwich stop', src: '/broll/chicken-sandwich.jpg', alt: 'A fried chicken sandwich with slaw and cheese next to a cup of seasoned fries on newspaper-print paper' },
  { caption: 'ST5 finale in theaters', src: '/broll/stranger-things-finale.jpg', alt: 'The Stranger Things 5 logo glowing red on a movie theater screen at the series finale' },
  { caption: 'Chicago with the bois', src: '/broll/chicago-rooftop.jpg', alt: 'Ten friends lined up on a Chicago rooftop terrace, with downtown towers behind them', wide: true },
  { caption: 'Streets of Chicago', src: '/broll/chicago-streets.jpg', alt: 'Friends at a downtown Chicago intersection on Grand Avenue, glass towers rising overhead' },
  { caption: 'Mid-jumper' },
]

const shots = frames.filter((f): f is Frame & { src: string } => Boolean(f.src))

export function Personal() {
  return (
    <section className="section personal" id="personal">
      <SectionHead index="05" kicker="Off-Screen" title="Life," accent="unscripted." note="The footage between the work: what I do when I'm not shipping code." />
      <div className="personal-grid">
        <Reveal className="hobbies">
          {hobbies.map(([name, text], n) => (
            <div key={name} className="hobby">
              <span className="mono">{String(n + 1).padStart(2, '0')}</span>
              <h3>{name}</h3>
              <p>{text}</p>
            </div>
          ))}
        </Reveal>
        <Reveal className="facts" delay={120}>
          <dl>
            {favorites.map(([k, v]) => (
              <div key={k}>
                <dt className="mono">{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </Reveal>
      </div>

      {shots.length > 0 && (
        <Reveal className="reel">
          {shots.map((f) => (
            <figure key={f.caption} className={f.wide ? 'frame wide' : 'frame'}>
              <img src={f.src} alt={f.alt ?? f.caption} loading="lazy" decoding="async" />
              <figcaption>{f.caption}</figcaption>
            </figure>
          ))}
        </Reveal>
      )}
    </section>
  )
}
