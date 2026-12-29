export type Demo = { src: string; url: string; label: string; seconds: number }

// Screen recordings of the live products, silent and looping. Nothing downloads until the
// card is near the screen, and only the one in view plays.
const demo = (name: string, url: string, seconds: number, label: string): Demo => ({ src: `${import.meta.env.BASE_URL}demos/${name}`, url, seconds, label })

export const DEMOS: Record<string, Demo> = {
  whereabout: demo('whereabout', 'playwhereabout.netlify.app', 8, 'Whereabout demo: a pin on the globe lands closer to Samarkand than the AI’s guess'),
  'three-clues': demo('three-clues', 'movie-in-three-clues.vercel.app', 8, 'Movie in Three Clues demo: two clues, then a correct guess of Knives Out for 200 points'),
  cinedna: demo('cinedna', 'cinedna-hpji.onrender.com', 10, 'CineDNA demo: searching “like Interstellar but darker” returns Sunshine as a 92% match'),
}
