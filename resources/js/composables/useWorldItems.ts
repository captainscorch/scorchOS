import type { WorldItem } from '@/components/world/route';
import { useProjects } from '@/composables/useProjects';
import { computed, type ComputedRef } from 'vue';

/**
 * Case studies that belong to the night half of the world: things built on
 * Daniel's own initiative rather than for a client. Every other case study
 * stands in the day. Within each half the order is the one of the portfolio.
 */
const NIGHT_SLUGS = new Set(['omarchy', 'lyftd', 'multidock', 'starhavoc', 'unlimited-dock', 'planrivo', 'captainscor.ch', 'photography']);

export const LETTERBOXD_PROFILE = 'https://letterboxd.com/captainscorch/';

/** Running time of the showreel that opens from the world, as the classic page states it on its tile. */
export const REEL_LENGTH = '1:50';

/**
 * The showreel stands as a screen beside Daniel's introduction, after the last
 * client project. On its cover the muted loop of the classic page plays; a
 * click opens the film itself (ShowreelDialog).
 */
const reel: WorldItem = {
    slug: 'showreel',
    kind: 'reel',
    client: 'Showreel',
    title: 'Showreel',
    image: '/video/showreel-loop-poster.webp',
    color: '#040e0c',
    date: '',
    categories: [],
    chapter: 'day',
    href: null,
    video: [
        { src: '/video/showreel-loop.av1.mp4', type: 'video/mp4; codecs="av01.0.08M.08"' },
        { src: '/video/showreel-loop.mp4', type: 'video/mp4' },
    ],
};

/** Where the reviews stand, as the link on the back of a poster names it. */
const REVIEW_SOURCE = 'Letterboxd';

interface Film {
    slug: string;
    title: string;
    by: string;
    year: string;
    color: string;
    /** Daniel's review on Letterboxd, word for word, with his rating out of five. */
    review?: { rating: number; text: string };
}

/**
 * The evening between the two halves: what Daniel watches and listens to. The
 * films are his four favourites on Letterboxd, with the posters he chose there
 * (public/img/world/films); each one links to its page on Letterboxd. Where he
 * has written a review, the poster can be turned over to read it (read from
 * his profile on 2026-11-28).
 */
const FILMS: Film[] = [
    {
        slug: 'blade-runner-2049',
        title: 'Blade Runner 2049',
        by: 'Denis Villeneuve',
        year: '2017',
        color: '#9db3bd',
        review: {
            rating: 5,
            text: 'After watching this a second time I appreciate this movie even more. Every single frame is wallpaper material and the story is perfectly paced, thought provoking and no minute feels wasted with the portrayed emotions and crazy scenery. The score beams you straight into 2049. This might be my favorite movie of all time.',
        },
    },
    {
        slug: 'interstellar',
        title: 'Interstellar',
        by: 'Christopher Nolan',
        year: '2014',
        color: '#8fa1ab',
        review: { rating: 5, text: 'masterpiece.' },
    },
    {
        slug: 'edge-of-tomorrow',
        title: 'Edge of Tomorrow',
        by: 'Doug Liman',
        year: '2014',
        color: '#5f7078',
        review: { rating: 5, text: 'Classic.' },
    },
    { slug: 'django-unchained', title: 'Django Unchained', by: 'Quentin Tarantino', year: '2012', color: '#b8332a' },
];

/** Four albums, in the order Daniel named them. Covers: public/img/world/music. */
const ALBUMS = [
    { slug: 'a-thousand-suns', title: 'A Thousand Suns', by: 'Linkin Park', year: '2010', color: '#cfccc8' },
    { slug: 'the-eminem-show', title: 'The Eminem Show', by: 'Eminem', year: '2002', color: '#a3271f' },
    { slug: 'the-life-of-pablo', title: 'The Life of Pablo', by: 'Kanye West', year: '2016', color: '#f0885a' },
    { slug: 'long-live-asap', title: 'Long.Live.A$AP', by: 'A$AP Rocky', year: '2013', color: '#3a3a3a' },
];

const evening: WorldItem[] = [
    ...FILMS.map(
        (film): WorldItem => ({
            slug: film.slug,
            kind: 'film',
            client: film.title,
            title: film.title,
            image: `/img/world/films/${film.slug}.jpg`,
            color: film.color,
            date: film.year,
            categories: [film.by, film.year],
            chapter: 'evening',
            href: `https://letterboxd.com/film/${film.slug}/`,
            review: film.review ? { ...film.review, source: REVIEW_SOURCE } : undefined,
        }),
    ),
    ...ALBUMS.map(
        (album): WorldItem => ({
            slug: album.slug,
            kind: 'album',
            client: album.title,
            title: album.title,
            image: `/img/world/music/${album.slug}.jpg`,
            color: album.color,
            date: album.year,
            categories: [album.by, album.year],
            chapter: 'evening',
            href: null,
        }),
    ),
];

export function useWorldItems(): { items: ComputedRef<WorldItem[]> } {
    const { projects } = useProjects();

    const items = computed<WorldItem[]>(() => {
        const all = projects.value.map(
            (project): WorldItem => ({
                slug: project.slug,
                kind: 'project',
                client: project.client,
                title: project.title,
                image: project.image,
                color: project.color,
                date: project.date,
                categories: Array.isArray(project.category) ? project.category : [project.category],
                chapter: NIGHT_SLUGS.has(project.slug) ? 'night' : 'day',
                href: `/case-study/${project.slug}`,
            }),
        );

        return [...all.filter((item) => item.chapter === 'day'), reel, ...evening, ...all.filter((item) => item.chapter === 'night')];
    });

    return { items };
}
