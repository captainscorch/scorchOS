<script setup lang="ts">
import ArrowLoop from '@/components/ArrowLoop.vue';
import CommandTrigger from '@/components/CommandTrigger.vue';
import FooterArea from '@/components/FooterArea.vue';
import LyftdLogo from '@/components/logos/LyftdLogo.vue';
import UnlimitedStudioLogo from '@/components/logos/UnlimitedStudioLogo.vue';
import IDEPreview from '@/components/playground/IDEPreview.vue';
import ProgressiveBlur from '@/components/ProgressiveBlur.vue';
import ShowreelTile from '@/components/ShowreelTile.vue';
import TextReveal from '@/components/TextReveal.vue';
import VersionSwitch from '@/components/world/VersionSwitch.vue';
import { useCommandMenu } from '@/composables/useCommandMenu';
import { usePosts } from '@/composables/usePosts';
import { useProjects } from '@/composables/useProjects';
import { useSocials } from '@/composables/useSocials';
import { formatDate } from '@/lib/dates';
import { library } from '@fortawesome/fontawesome-svg-core';
import {
    faAddressCard,
    faArrowUpRight,
    faBriefcase,
    faBrowser,
    faBuilding,
    faChevronDown,
    faChevronRight,
    faCode,
    faCodeBranch,
    faFile,
    faFolder,
    faFolderOpen,
    faStarfighter,
    faUpRightFromSquare,
    faUserBountyHunter,
} from '@fortawesome/sharp-light-svg-icons';
import { faMoon, faSun } from '@fortawesome/sharp-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome';
import { Head, Link } from '@inertiajs/vue3';
import gsap from 'gsap';
import { ChevronDown, CornerDownLeft } from 'lucide-vue-next';

import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';

// Glowing card effect configuration
const CONFIG = {
    proximity: 40,
    spread: 80,
    blur: 16,
    gap: 32,
    vertical: false,
    opacity: 0,
};

let glowAnimationFrame: number | null = null;

const { t, locale } = useI18n();
const { getProject } = useProjects();
const { posts, getAllCategories, getAllTags, getPostsByCategory } = usePosts();
const socials = useSocials();

const latestPosts = computed(() => posts.value.slice(0, 3));

// Blog stats
const blogStats = computed(() => {
    const categories = getAllCategories();
    return {
        total: posts.value.length,
        categories: categories.map((cat) => ({
            name: cat,
            count: getPostsByCategory(cat).length,
        })),
        totalTags: getAllTags().length,
    };
});

const getCategoryIcon = (category: string) => {
    switch (category) {
        case 'Journal':
            return '/icons/system-regular-20-bookmark-hover-bookmark-1.json';
        case 'Craft':
            return '/icons/system-regular-34-code-hover-code.json';
        default:
            return '/icons/system-regular-20-bookmark-hover-bookmark-1.json';
    }
};

library.add(
    faSun,
    faMoon,
    faBriefcase,
    faBuilding,
    faUserBountyHunter,
    faCode,
    faCodeBranch,
    faStarfighter,
    faAddressCard,
    faFolder,
    faFolderOpen,
    faChevronDown,
    faChevronRight,
    faFile,
    faArrowUpRight,
    faArrowUpRight,
    faBrowser,
    faUpRightFromSquare,
);

const pageTitle = 'Daniel Schmier – Design Engineer';
const pageDescription = 'Personal website, portfolio, blog, and code playground of Daniel Schmier.';
const ogTitle = 'Daniel Schmier – Design Engineer';

// Someone who opened /classic by its own address stays on the classic page when
// they click the name; `/` would hand them the world unless they chose otherwise.
const homeAddress = typeof window !== 'undefined' && window.location.pathname === '/classic' ? '/classic' : '/';

// The landing page has three addresses (/, /world, /classic) and one content: search
// engines are pointed at / for all of them.
const canonicalUrl = computed(() => (typeof window !== 'undefined' ? `${window.location.origin}/` : ''));

const ogUrl = computed(() => {
    if (typeof window !== 'undefined') {
        return window.location.href;
    }
    return '';
});

const jsonLd = computed(() => {
    const baseUrl = typeof window !== 'undefined' ? window.location.origin : 'https://captainscor.ch';
    const profileImage = `${baseUrl}/img/favicons/web-app-manifest-512x512.png`;
    const personId = `${baseUrl}#person`;
    const websiteId = `${baseUrl}#website`;
    const homePageId = `${baseUrl}#webpage`;
    const socialProfiles = socials
        .filter((social) => social.url.startsWith('http://') || social.url.startsWith('https://'))
        .map((social) => social.url);

    return {
        '@context': 'https://schema.org',
        '@graph': [
            {
                '@type': 'Person',
                '@id': personId,
                name: 'Daniel Schmier',
                url: baseUrl,
                image: profileImage,
                sameAs: socialProfiles,
                homeLocation: {
                    '@type': 'Place',
                    name: 'Kassel, Germany',
                },
            },
            {
                '@type': 'WebSite',
                '@id': websiteId,
                name: 'Daniel Schmier',
                url: baseUrl,
                inLanguage: locale.value === 'de' ? 'de-DE' : 'en-US',
                publisher: { '@id': personId },
            },
            {
                '@type': 'WebPage',
                '@id': homePageId,
                name: pageTitle,
                description: pageDescription,
                url: baseUrl,
                isPartOf: { '@id': websiteId },
                about: { '@id': personId },
            },
        ],
    };
});

// Portfolio folder structure
const productSlugs = ['lyftd', 'way.food', 'unlimited-dock'];
const developmentSlugs = ['weingut-heck'];

const productProjects = computed(() => {
    return productSlugs.map((slug) => getProject(slug)).filter((p): p is NonNullable<typeof p> => p != null);
});

const developmentProjects = computed(() => {
    return developmentSlugs.map((slug) => getProject(slug)).filter((p): p is NonNullable<typeof p> => p != null);
});

// Folder expansion state
const isPortfolioExpanded = ref(true);
const isProductExpanded = ref(true);
const isDevelopmentExpanded = ref(true);
const isPastWorkExpanded = ref(true);

const togglePortfolio = () => {
    isPortfolioExpanded.value = !isPortfolioExpanded.value;
};

const toggleProduct = () => {
    isProductExpanded.value = !isProductExpanded.value;
};

const toggleDevelopment = () => {
    isDevelopmentExpanded.value = !isDevelopmentExpanded.value;
};

const togglePastWork = () => {
    isPastWorkExpanded.value = !isPastWorkExpanded.value;
};

const pastWorkLinks = [
    { url: 'https://omarchy.org', label: 'Omarchy', image: '/img/projects/omarchy-thumbnail.webp', alt: 'Omarchy' },
    { url: 'https://way.food', label: 'way.food', image: '/img/projects/wayfood-thumbnail-4.webp', alt: 'way.food' },
    {
        url: 'https://keine-panik-festival.de',
        label: 'Keine Panik',
        image: '/img/projects/keine-panik-thumbnail-3.webp',
        alt: 'Keine Panik Festival',
    },
    { url: 'https://theloz.co', label: 'The Loz', image: '/img/projects/loz-thumbnail-2.webp', alt: 'The Loz' },
    { url: 'https://icemaenner.com', label: 'Icemänner', image: '/img/projects/icemaenner-thumbnail.webp', alt: 'Icemänner' },
    { url: 'https://www.hubner-group.com', label: 'HÜBNER Group', image: '/img/projects/hubner-group-thumbnail.webp', alt: 'HÜBNER Group' },
    // { url: 'https://dixxhardseltzer.com', label: 'Dixx', image: '/img/projects/dixxhardseltzer-thumbnail.webp', alt: 'Dixx Hard Seltzer' },
    {
        url: 'https://tamplenplasticsurgery.com',
        label: 'Tamplen',
        image: '/img/projects/tamplenplasticsurgery-thumbnail.webp',
        alt: 'Tamplen Plastic Surgery',
    },
    { url: 'https://cale-design.com', label: 'cale design', image: '/img/projects/caledesign-thumbnail-2.webp', alt: 'cale design' },
    {
        url: 'https://messtechnik-sassner.de',
        label: 'Sassner Mess- und Ortungstechnik',
        image: '/img/projects/messtechnik-sassner-thumbnail.webp',
        alt: 'Sassner Mess- und Ortungstechnik',
    },
];

const isCardOpen = ref(false);

const toggleCard = () => {
    isCardOpen.value = !isCardOpen.value;
};

const closeCard = () => {
    isCardOpen.value = false;
};

const pageContainer = ref<HTMLElement | null>(null);

const { open: openCommandMenu } = useCommandMenu();

// Mobile detection
const isMobile = ref(false);

const checkMobile = () => {
    isMobile.value = window.innerWidth <= 990;
};

// Glowing card pointer tracking
const UPDATE = (event: PointerEvent) => {
    if (isMobile.value) return;

    if (glowAnimationFrame) {
        cancelAnimationFrame(glowAnimationFrame);
    }

    glowAnimationFrame = requestAnimationFrame(() => {
        const CARDS = document.querySelectorAll('.glowing-card') as NodeListOf<HTMLElement>;

        for (const CARD of CARDS) {
            const CARD_BOUNDS = CARD.getBoundingClientRect();
            const isInProximity =
                event.x > CARD_BOUNDS.left - CONFIG.proximity &&
                event.x < CARD_BOUNDS.left + CARD_BOUNDS.width + CONFIG.proximity &&
                event.y > CARD_BOUNDS.top - CONFIG.proximity &&
                event.y < CARD_BOUNDS.top + CARD_BOUNDS.height + CONFIG.proximity;

            CARD.style.setProperty('--active', isInProximity ? '1' : String(CONFIG.opacity));

            if (isInProximity) {
                const ANGLE =
                    (Math.atan2(event.y - (CARD_BOUNDS.top + CARD_BOUNDS.height * 0.5), event.x - (CARD_BOUNDS.left + CARD_BOUNDS.width * 0.5)) *
                        180) /
                    Math.PI;
                CARD.style.setProperty('--start', String((ANGLE < 0 ? ANGLE + 360 : ANGLE) + 90));
            }
        }

        glowAnimationFrame = null;
    });
};

// Mobile thumbnail preview
const activeThumbnailIndex = ref<number | null>(null);
const activeSpecialThumbnail = ref<string | null>(null);

// Logo position detection for thumbnail alignment
const lyftdLogoRef = ref<HTMLElement | null>(null);
const unlimitedLogoRef = ref<HTMLElement | null>(null);
const isLyftdNearRightEdge = ref(false);
const isUnlimitedNearRightEdge = ref(false);

const checkLogoPosition = (logoRef: HTMLElement | null, isNearRightEdge: any) => {
    if (!logoRef || !isMobile.value) {
        isNearRightEdge.value = false;
        return;
    }

    const logoRect = logoRef.getBoundingClientRect();
    const viewportWidth = window.innerWidth;
    const logoRightEdge = logoRect.right;
    const logoLeftEdge = logoRect.left;

    const distanceToRight = viewportWidth - logoRightEdge;
    const distanceToLeft = logoLeftEdge;

    const shouldAlignRight = distanceToRight < distanceToLeft;
    isNearRightEdge.value = shouldAlignRight;
};

const checkLyftdPosition = () => {
    checkLogoPosition(lyftdLogoRef.value, isLyftdNearRightEdge);
};

const checkUnlimitedPosition = () => {
    checkLogoPosition(unlimitedLogoRef.value, isUnlimitedNearRightEdge);
};

const onFooterLanguageSwitched = () => {
    checkLyftdPosition();
    checkUnlimitedPosition();
};

const toggleThumbnail = (index: number) => {
    if (!isMobile.value || (isMobile.value && activeThumbnailIndex.value === index)) {
        const link = pastWorkLinks[index];
        if (link) {
            window.open(link.url, '_blank');
        }
        return;
    }

    if (activeThumbnailIndex.value === index) {
        activeThumbnailIndex.value = null;
    } else {
        activeThumbnailIndex.value = index;
        activeSpecialThumbnail.value = null;
    }
};

const toggleSpecialThumbnail = (type: string) => {
    if (!isMobile.value || (isMobile.value && activeSpecialThumbnail.value === type)) {
        const url =
            type === 'unlimited'
                ? 'https://unlimited.studio/?utm_campaign=watermark&utm_medium=website&utm_source=captainscor.ch'
                : 'https://lyftd.app/?utm_campaign=watermark&utm_medium=website&utm_source=captainscor.ch';
        window.open(url, '_blank');
        return;
    }

    if (activeSpecialThumbnail.value === type) {
        activeSpecialThumbnail.value = null;
    } else {
        activeSpecialThumbnail.value = type;
        activeThumbnailIndex.value = null;
    }
};

const closeThumbnail = () => {
    activeThumbnailIndex.value = null;
    activeSpecialThumbnail.value = null;
};

const profileRef = ref<HTMLElement | null>(null);
const whatIDoRef = ref<HTMLElement | null>(null);
const navigationGridRef = ref<HTMLElement | null>(null);
const isWhatIDoVisible = ref(false);
let whatIDoObserver: IntersectionObserver | null = null;

const handleClickOutside = (event: Event) => {
    if (profileRef.value && !profileRef.value.contains(event.target as Node)) {
        closeCard();
    }

    // Only close thumbnails if clicking outside of thumbnail links
    const target = event.target as HTMLElement;
    if (!target.closest('.link-with-thumbnail')) {
        closeThumbnail();
    }
};

// Starfighter animation
const isStarfighterFlying = ref(false);
const isStarfighterCooldown = ref(false);

const triggerStarfighterAnimation = () => {
    if (isStarfighterFlying.value || isStarfighterCooldown.value) return;

    isStarfighterFlying.value = true;

    setTimeout(() => {
        isStarfighterFlying.value = false;
        isStarfighterCooldown.value = true;

        setTimeout(() => {
            isStarfighterCooldown.value = false;
        }, 3000);
    }, 1000);
};

// Scroll to navigation grid when Enter is pressed and "What I Do" is visible
const descriptionRevealRef = ref<InstanceType<typeof TextReveal> | null>(null);
let releaseTimer: ReturnType<typeof setTimeout> | null = null;

const releaseDescription = () => {
    if (releaseTimer) {
        clearTimeout(releaseTimer);
        releaseTimer = null;
    }

    window.removeEventListener('scrollend', releaseDescription);
    descriptionRevealRef.value?.release();
};

const scrollToNextArea = () => {
    if (!navigationGridRef.value) return;

    // Park the headline until the page has settled, so the reveal plays on arrival
    // instead of scrubbing past while the smooth scroll is still running
    descriptionRevealRef.value?.hold();
    window.addEventListener('scrollend', releaseDescription, { once: true });
    releaseTimer = setTimeout(releaseDescription, 1600);

    navigationGridRef.value.scrollIntoView({ behavior: 'smooth', block: 'start' });
};

const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Enter' && isWhatIDoVisible.value) {
        event.preventDefault();
        scrollToNextArea();
    }
};

const animateLogos = () => {
    if (unlimitedLogoRef.value) {
        gsap.killTweensOf(unlimitedLogoRef.value);
        gsap.fromTo(
            unlimitedLogoRef.value,
            { scale: 0.8, opacity: 0, filter: 'blur(4px)' },
            { scale: 1, opacity: 1, filter: 'blur(0px)', duration: 0.8, delay: 0.6, ease: 'back.out(1.8)' },
        );
    }

    if (lyftdLogoRef.value) {
        gsap.killTweensOf(lyftdLogoRef.value);
        gsap.fromTo(
            lyftdLogoRef.value,
            { scale: 0.8, opacity: 0, filter: 'blur(4px)' },
            { scale: 1, opacity: 1, filter: 'blur(0px)', duration: 0.8, delay: 2.0, ease: 'back.out(1.8)' },
        );
    }
};

onMounted(() => {
    document.documentElement.classList.add('page-welcome');

    document.addEventListener('click', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);

    checkMobile();
    window.addEventListener('resize', checkMobile);

    const CONTAINER = document.querySelector('.glowing-card--container');

    // Only add pointermove listener on desktop
    if (!isMobile.value) {
        document.body.addEventListener('pointermove', UPDATE);
    }

    // Handle resize between mobile and desktop for glow effect
    const glowResizeHandler = () => {
        const wasMobile = isMobile.value;
        checkMobile();

        if (wasMobile !== isMobile.value) {
            if (isMobile.value) {
                document.body.removeEventListener('pointermove', UPDATE);
            } else {
                document.body.addEventListener('pointermove', UPDATE);
            }
        }
    };
    window.addEventListener('resize', glowResizeHandler);

    const RESTYLE = () => {
        if (CONTAINER) {
            (CONTAINER as HTMLElement).style.setProperty('--gap', String(CONFIG.gap));
            (CONTAINER as HTMLElement).style.setProperty('--blur', String(CONFIG.blur));
            (CONTAINER as HTMLElement).style.setProperty('--spread', String(CONFIG.spread));
            (CONTAINER as HTMLElement).style.setProperty('--direction', CONFIG.vertical ? 'column' : 'row');
            (CONTAINER as HTMLElement).style.setProperty('--opacity', String(CONFIG.opacity));
        }
    };

    RESTYLE();

    setTimeout(() => {
        checkLyftdPosition();
        checkUnlimitedPosition();
    }, 100);
    window.addEventListener('resize', checkLyftdPosition);
    window.addEventListener('resize', checkUnlimitedPosition);

    // Intersection Observer for "What I Do" heading
    nextTick(() => {
        if (whatIDoRef.value) {
            whatIDoObserver = new IntersectionObserver(
                (entries) => {
                    entries.forEach((entry) => {
                        isWhatIDoVisible.value = entry.isIntersecting;
                    });
                },
                {
                    threshold: 0.5,
                },
            );
            whatIDoObserver.observe(whatIDoRef.value);
        }
    });

    // Page Load Animations
    if (pageContainer.value) {
        gsap.fromTo(pageContainer.value, { opacity: 0 }, { opacity: 1, duration: 0.8, ease: 'power2.out' });
    }

    animateLogos();
});

watch(locale, () => {
    animateLogos();
});

onUnmounted(() => {
    document.documentElement.classList.remove('page-welcome');
    document.removeEventListener('click', handleClickOutside);
    document.removeEventListener('keydown', handleKeyDown);
    window.removeEventListener('scrollend', releaseDescription);
    if (releaseTimer) clearTimeout(releaseTimer);
    window.removeEventListener('resize', checkMobile);
    window.removeEventListener('resize', checkLyftdPosition);
    window.removeEventListener('resize', checkUnlimitedPosition);
    if (whatIDoObserver && whatIDoRef.value) {
        whatIDoObserver.unobserve(whatIDoRef.value);
        whatIDoObserver.disconnect();
    }

    // Cleanup glowing card effect
    if (glowAnimationFrame) {
        cancelAnimationFrame(glowAnimationFrame);
    }
    if (!isMobile.value) {
        document.body.removeEventListener('pointermove', UPDATE);
    }
});

const fadeUpMotion = {
    initial: {
        opacity: 0,
        y: 100,
    },
    visibleOnce: {
        opacity: 1,
        y: 0,
        transition: {
            duration: 800,
            ease: 'easeOut',
        },
    },
};
</script>

<template>
    <Head :title="pageTitle">
        <!-- Standard meta tags -->
        <meta name="description" :content="pageDescription" />

        <!-- Open Graph / Facebook (Meta) -->
        <link rel="canonical" :href="canonicalUrl" />

        <meta property="og:url" :content="ogUrl" />
        <meta property="og:title" :content="ogTitle" />
        <meta property="og:description" :content="pageDescription" />

        <!-- Twitter (X) -->
        <meta name="twitter:url" :content="ogUrl" />
        <meta name="twitter:title" :content="ogTitle" />
        <meta name="twitter:description" :content="pageDescription" />

        <!-- JSON-LD -->
        <component :is="'script'" type="application/ld+json">
            {{ JSON.stringify(jsonLd) }}
        </component>
    </Head>
    <div ref="pageContainer" class="mx-auto h-full min-h-dvh max-w-7xl px-6 pt-32 md:pt-40 lg:px-8">
        <!-- Header / Navigation -->
        <header class="pointer-events-none fixed top-0 right-0 left-0 z-100 mx-auto">
            <ProgressiveBlur class="absolute inset-0 -z-10 h-full w-full" />
            <div class="mx-auto flex w-full max-w-7xl items-center justify-between p-6 lg:px-8">
                <!-- Name (Top Left) -->
                <div class="pointer-events-auto">
                    <Link
                        :href="homeAddress"
                        class="scramble-trigger vt-site-name inline-block text-sm font-bold tracking-wider text-neutral-900 uppercase dark:text-white"
                        >Daniel Schmier</Link
                    >
                </div>

                <!-- Centered Toggle -->
                <div
                    class="vt-site-nav pointer-events-auto fixed bottom-[calc(1.5rem+env(safe-area-inset-bottom))] left-1/2 flex -translate-x-1/2 transform items-center gap-0 rounded-full border border-neutral-200 bg-white/80 p-1.5 shadow-2xl backdrop-blur-xs md:absolute md:bottom-auto md:gap-2 dark:border-white/10 dark:bg-neutral-900/80"
                >
                    <!-- The same landing page as a flight; the switch names both versions -->
                    <VersionSwitch current="classic" />
                    <Link
                        href="/about"
                        :class="[
                            'group flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium text-neutral-500 transition-all duration-300 hover:cursor-pointer hover:bg-neutral-100 hover:text-neutral-900 dark:text-white/50 dark:hover:bg-white/5 dark:hover:text-white',
                            locale === 'de' ? 'w-[98px]' : 'w-fit',
                        ]"
                    >
                        <span>{{ t('home.navigation.about') }}</span>
                    </Link>
                    <Link
                        href="/portfolio"
                        class="group flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium text-neutral-500 transition-all duration-300 hover:cursor-pointer hover:bg-neutral-100 hover:text-neutral-900 dark:text-white/50 dark:hover:bg-white/5 dark:hover:text-white"
                    >
                        <span>{{ t('home.navigation.viewPortfolio') }}</span>
                    </Link>
                </div>

                <!-- Command Menu (Top Right) -->
                <div class="pointer-events-auto flex items-center gap-4">
                    <CommandTrigger @click="openCommandMenu" />
                </div>
            </div>
        </header>

        <section class="relative flex h-full min-h-fit flex-col items-start justify-start gap-y-32 pb-16">
            <h1
                class="relative max-w-[290px] font-sans text-3xl leading-[130%] font-bold md:max-w-full md:text-[clamp(2.25rem,5vw,5.6rem)] md:leading-[150%]"
            >
                <TextReveal :text="t('home.tagline.prefix')" :delay="0.2" class="align-baseline" /><span class="hidden md:inline">&nbsp;</span>
                <a
                    ref="unlimitedLogoRef"
                    class="link-with-thumbnail growing-border z-10 inline-flex items-center py-1 hover:cursor-ne-resize"
                    :class="{ 'is-active': activeSpecialThumbnail === 'unlimited' }"
                    href="https://unlimited.studio/?utm_campaign=watermark&utm_medium=website&utm_source=captainscor.ch"
                    target="_blank"
                    @click.prevent="toggleSpecialThumbnail('unlimited')"
                >
                    <UnlimitedStudioLogo class="svg-logo svg-logo--nudge-down h-[0.85em] w-auto fill-teal-black dark:fill-off-white" />
                    <div
                        class="thumbnail-preview-wrapper"
                        :class="{
                            'is-active': activeSpecialThumbnail === 'unlimited',
                            'right-aligned': isUnlimitedNearRightEdge,
                        }"
                    >
                        <img
                            class="thumbnail-preview"
                            src="/img/projects/unlimitedstudio-thumbnail.webp"
                            alt="unlimited.studio"
                            width="300"
                            height="300"
                        />
                    </div> </a
                ><span class="hidden md:inline">&nbsp;</span>
                <TextReveal :text="t('home.tagline.middleOne')" :delay="1.1" class="align-baseline" />
                <TextReveal :text="t('home.tagline.middleTwo')" :delay="1.5" class="align-baseline" />
                <span :class="[($i18n.locale === 'de' ? 'inline' : 'hidden') + ' md:inline']">&nbsp;</span>
                <a
                    ref="lyftdLogoRef"
                    class="link-with-thumbnail growing-border z-5 inline-flex items-center py-1 hover:cursor-ne-resize"
                    :class="{ 'is-active': activeSpecialThumbnail === 'lyftd' }"
                    href="https://lyftd.app/?utm_campaign=watermark&utm_medium=website&utm_source=captainscor.ch"
                    target="_blank"
                    @click.prevent="toggleSpecialThumbnail('lyftd')"
                >
                    <LyftdLogo class="svg-logo h-[0.85em] w-auto fill-teal-black dark:fill-off-white" />
                    <div
                        class="thumbnail-preview-wrapper"
                        :class="{
                            'is-active': activeSpecialThumbnail === 'lyftd',
                            'right-aligned': isLyftdNearRightEdge,
                        }"
                    >
                        <img class="thumbnail-preview" src="/img/projects/lyftd-thumbnail.webp" alt="lyftd" width="300" height="300" />
                    </div> </a
                ><TextReveal :text="t('home.tagline.suffix')" :delay="2.3" class="align-baseline" />
            </h1>
            <!-- Intro Area -->
            <div class="relative w-full">
                <div class="flex flex-col items-start gap-1 md:flex-row md:items-center">
                    <span class="flex items-center"
                        ><h2 ref="whatIDoRef" class="mr-2 text-sm tracking-widest text-neutral-500 uppercase dark:text-white/30">
                            {{ t('home.intro.whoAmI') }}
                        </h2>
                        <div
                            v-if="!isMobile"
                            class="flex size-5 items-center justify-center rounded-sm border border-neutral-200 bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-800"
                        >
                            <CornerDownLeft class="size-2.5 text-neutral-500 dark:text-neutral-400" />
                        </div>
                        <span v-if="!isMobile" class="ml-2 text-xs text-neutral-500 dark:text-neutral-400">{{ t('home.intro.scrollHint') }}</span>
                        <button
                            v-if="isMobile"
                            type="button"
                            :aria-label="t('home.intro.continue')"
                            class="-m-2.5 flex cursor-pointer p-2.5"
                            @click="scrollToNextArea"
                        >
                            <span
                                class="flex size-5 items-center justify-center rounded-sm border border-neutral-200 bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-800"
                            >
                                <ChevronDown class="size-2.5 text-neutral-500 dark:text-neutral-400" />
                            </span></button
                    ></span>
                    <span v-if="isMobile" class="text-xs text-neutral-500 dark:text-neutral-400">{{ t('home.intro.swipeHint') }}</span>
                </div>

                <!-- Navigation Bento Grid -->
                <div class="relative mt-32 scroll-mt-32" ref="navigationGridRef">
                    <h3 class="text-base font-medium text-neutral-900 dark:text-white">
                        <TextReveal
                            ref="descriptionRevealRef"
                            :scroll-trigger="true"
                            :scrub="1"
                            start="top 50%"
                            end="+=200"
                            :markers="false"
                            :text="t('home.intro.description')"
                        />
                    </h3>
                </div>

                <div class="glowing-card--container mt-12 mb-16 grid grid-cols-1 gap-4 md:grid-cols-12 md:grid-rows-2 md:gap-6 lg:grid-cols-12">
                    <!-- Portfolio -->
                    <div
                        v-motion
                        :initial="fadeUpMotion.initial"
                        :visible-once="{
                            ...fadeUpMotion.visibleOnce,
                            transition: { ...fadeUpMotion.visibleOnce.transition, delay: 200 },
                        }"
                        class="glowing-card mobile-focus-glow portfolio-icon group relative z-50 col-span-1 row-span-1 overflow-visible rounded-2xl md:col-span-4 md:row-span-1"
                    >
                        <div class="glows"></div>
                        <div
                            class="glowing-card-content relative h-full overflow-hidden rounded-2xl border border-neutral-200 bg-white/100 p-4 backdrop-blur-md transition-all duration-500 group-hover:border-brand-400/50 group-hover:shadow-2xl dark:border-white/10 dark:bg-neutral-900/50"
                        >
                            <div
                                class="absolute inset-0 z-0 bg-gradient-to-br from-brand-400/5 to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100"
                            ></div>
                            <div class="relative z-10 flex h-full flex-col justify-between">
                                <Link href="/portfolio">
                                    <div class="flex items-start justify-between">
                                        <span
                                            class="flex size-12 items-center justify-center rounded-full bg-neutral-100 text-neutral-900 dark:bg-white/10 dark:text-white"
                                        >
                                            <lord-icon
                                                src="/icons/system-regular-165-view-carousel-hover-carousel.json"
                                                trigger="morph"
                                                target=".portfolio-icon"
                                                style="width: 20px; height: 20px"
                                                class="current-color opacity-60 group-hover:opacity-100"
                                            >
                                            </lord-icon>
                                        </span>
                                        <span
                                            class="cursor-pointer rounded-full border border-neutral-200 bg-neutral-100 px-3 py-1.5 text-[10px] text-neutral-600 backdrop-blur-xs transition-colors hover:border-neutral-300 hover:text-neutral-900 dark:border-white/10 dark:bg-neutral-900/50 dark:text-neutral-300 dark:hover:border-neutral-600 dark:hover:text-white"
                                        >
                                            {{ t('home.navigation.caseStudies') }}
                                        </span>
                                    </div></Link
                                >
                                <div class="mt-8 p-2 md:mt-4">
                                    <Link href="/portfolio">
                                        <h3 class="mb-1 font-sans text-xl font-bold text-neutral-900 md:text-2xl dark:text-white">
                                            {{ t('home.navigation.portfolio') }}
                                        </h3></Link
                                    >

                                    <!-- Folder Directory Tree -->
                                    <div class="relative font-mono text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
                                        <!-- Portfolio Folder Container -->
                                        <div class="relative">
                                            <div
                                                v-if="isPortfolioExpanded"
                                                class="absolute top-8 bottom-0 left-[13px] w-px bg-neutral-300 dark:bg-neutral-700"
                                            ></div>

                                            <!-- Main Portfolio Folder -->
                                            <button
                                                type="button"
                                                class="group/portfolio group relative mb-1 flex w-full cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-left transition-all hover:bg-neutral-100/50 hover:text-neutral-900 dark:hover:bg-white/5 dark:hover:text-white"
                                                @click="togglePortfolio"
                                            >
                                                <FontAwesomeIcon
                                                    :icon="
                                                        isPortfolioExpanded
                                                            ? 'fa-sharp fa-light fa-chevron-down'
                                                            : 'fa-sharp fa-light fa-chevron-right'
                                                    "
                                                    class="h-3 w-3 flex-shrink-0 text-neutral-500 transition-transform"
                                                />
                                                <FontAwesomeIcon
                                                    :icon="isPortfolioExpanded ? 'fa-sharp fa-light fa-folder-open' : 'fa-sharp fa-light fa-folder'"
                                                    class="h-3.5 w-3.5 flex-shrink-0 text-neutral-500 transition-all duration-200 group-hover/portfolio:text-neutral-900 dark:text-neutral-500 dark:group-hover/portfolio:text-white"
                                                />
                                                <span class="leading-normal font-medium text-neutral-700 dark:text-neutral-300">{{
                                                    t('home.navigation.portfolioFolder')
                                                }}</span>
                                            </button>

                                            <!-- Design Subfolder -->
                                            <div v-if="isPortfolioExpanded" class="relative mb-1 ml-6">
                                                <div
                                                    v-if="isProductExpanded && productProjects.length > 0"
                                                    class="absolute top-8 bottom-0 left-[13px] w-px bg-neutral-300 dark:bg-neutral-700"
                                                ></div>

                                                <button
                                                    type="button"
                                                    class="group/product group mb-1 flex w-full cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-left transition-all hover:bg-neutral-100/50 hover:text-neutral-900 dark:hover:bg-white/5 dark:hover:text-white"
                                                    @click.stop="toggleProduct"
                                                >
                                                    <FontAwesomeIcon
                                                        :icon="
                                                            isProductExpanded
                                                                ? 'fa-sharp fa-light fa-chevron-down'
                                                                : 'fa-sharp fa-light fa-chevron-right'
                                                        "
                                                        class="h-3 w-3 flex-shrink-0 text-neutral-500 transition-transform"
                                                    />
                                                    <FontAwesomeIcon
                                                        :icon="isProductExpanded ? 'fa-sharp fa-light fa-folder-open' : 'fa-sharp fa-light fa-folder'"
                                                        class="h-3.5 w-3.5 flex-shrink-0 text-neutral-500 transition-all duration-200 group-hover/product:text-neutral-900 dark:text-neutral-500 dark:group-hover/product:text-white"
                                                    />
                                                    <span class="leading-normal font-medium text-neutral-700 dark:text-neutral-300">{{
                                                        t('home.navigation.productFolder')
                                                    }}</span>
                                                </button>
                                                <!-- Product Projects -->
                                                <div v-if="isProductExpanded" class="ml-8 space-y-0.5">
                                                    <Link
                                                        v-for="project in productProjects"
                                                        :key="project.id"
                                                        :href="`/case-study/${project.slug}`"
                                                        class="group/project relative flex items-center gap-2 rounded px-1.5 py-1 text-neutral-500 transition-all hover:cursor-ne-resize hover:bg-neutral-100/50 hover:text-neutral-900 dark:text-neutral-500 dark:hover:bg-white/5 dark:hover:text-white"
                                                        @click.stop
                                                    >
                                                        <!-- Horizontal Line -->
                                                        <!--
                                                        <span
                                                            class="pointer-events-none absolute top-1/2 left-[-19px] h-px w-[14px] -translate-y-1/2 bg-neutral-300 dark:bg-neutral-700"
                                                        ></span>
                                                        -->
                                                        <FontAwesomeIcon
                                                            icon="fa-sharp fa-light fa-file"
                                                            class="h-3 w-3 flex-shrink-0 text-neutral-500 transition-all duration-200 group-hover/project:text-neutral-900 dark:text-neutral-500 dark:group-hover/project:text-white"
                                                        />
                                                        <span class="truncate leading-normal">{{ project.client }}</span>
                                                        <span class="ml-auto hidden items-center justify-center group-hover/project:inline-flex"
                                                            ><FontAwesomeIcon
                                                                icon="fa-sharp fa-light fa-arrow-up-right"
                                                                class="h-3 w-3 flex-shrink-0 text-neutral-900 dark:text-white"
                                                        /></span>
                                                    </Link>
                                                </div>
                                            </div>

                                            <!-- Development Subfolder -->
                                            <div v-if="isPortfolioExpanded" class="relative ml-6">
                                                <div
                                                    v-if="isDevelopmentExpanded && developmentProjects.length > 0"
                                                    class="absolute top-8 bottom-0 left-[13px] w-px bg-neutral-300 dark:bg-neutral-700"
                                                ></div>

                                                <button
                                                    type="button"
                                                    class="group/development group mb-1 flex w-full cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-left transition-all hover:bg-neutral-100/50 hover:text-neutral-900 dark:hover:bg-white/5 dark:hover:text-white"
                                                    @click.stop="toggleDevelopment"
                                                >
                                                    <FontAwesomeIcon
                                                        :icon="
                                                            isDevelopmentExpanded
                                                                ? 'fa-sharp fa-light fa-chevron-down'
                                                                : 'fa-sharp fa-light fa-chevron-right'
                                                        "
                                                        class="h-3 w-3 flex-shrink-0 text-neutral-500 transition-transform"
                                                    />
                                                    <FontAwesomeIcon
                                                        :icon="
                                                            isDevelopmentExpanded ? 'fa-sharp fa-light fa-folder-open' : 'fa-sharp fa-light fa-folder'
                                                        "
                                                        class="h-3.5 w-3.5 flex-shrink-0 text-neutral-500 transition-all duration-200 group-hover/development:text-neutral-900 dark:text-neutral-500 dark:group-hover/development:text-white"
                                                    />
                                                    <span class="leading-normal font-medium text-neutral-700 dark:text-neutral-300">{{
                                                        t('home.navigation.developmentFolder')
                                                    }}</span>
                                                </button>
                                                <!-- Development Projects -->
                                                <div v-if="isDevelopmentExpanded" class="ml-8 space-y-0.5">
                                                    <Link
                                                        v-for="project in developmentProjects"
                                                        :key="project.id"
                                                        :href="`/case-study/${project.slug}`"
                                                        class="group/project relative flex items-center gap-2 rounded px-1.5 py-1 text-neutral-500 transition-all hover:cursor-ne-resize hover:bg-neutral-100/50 hover:text-neutral-900 dark:text-neutral-500 dark:hover:bg-white/5 dark:hover:text-white"
                                                        @click.stop
                                                    >
                                                        <!-- Horizontal Line -->
                                                        <!--
                                                        <span
                                                            class="hidden pointer-events-none absolute top-1/2 left-[-19px] h-px w-[14px] -translate-y-1/2 bg-neutral-300 dark:bg-neutral-700"
                                                        ></span>
                                                        -->
                                                        <FontAwesomeIcon
                                                            icon="fa-sharp fa-light fa-file"
                                                            class="h-3 w-3 flex-shrink-0 text-neutral-500 transition-all duration-200 group-hover/project:text-neutral-900 dark:text-neutral-500 dark:group-hover/project:text-white"
                                                        />
                                                        <span class="truncate leading-normal">{{ project.client }}</span>
                                                        <span class="ml-auto hidden items-center justify-center group-hover/project:inline-flex"
                                                            ><FontAwesomeIcon
                                                                icon="fa-sharp fa-light fa-arrow-up-right"
                                                                class="h-3 w-3 flex-shrink-0 text-neutral-900 dark:text-white"
                                                        /></span>
                                                    </Link>
                                                </div>
                                            </div>

                                            <Link
                                                v-if="isPortfolioExpanded"
                                                href="/portfolio"
                                                class="group/more-case-studies mt-1 ml-6 flex items-center gap-2 rounded px-1.5 py-1 text-neutral-500 transition-all hover:cursor-ne-resize hover:bg-neutral-100/50 hover:text-neutral-900 dark:text-neutral-500 dark:hover:bg-white/5 dark:hover:text-white"
                                            >
                                                <FontAwesomeIcon
                                                    icon="fa-sharp fa-light fa-up-right-from-square"
                                                    class="h-3.5 w-3.5 flex-shrink-0 text-neutral-500 transition-all duration-200 group-hover/more-case-studies:text-neutral-900 dark:text-neutral-500 dark:group-hover/more-case-studies:text-white"
                                                />
                                                <span class="truncate leading-normal">
                                                    {{ t('home.navigation.moreCaseStudiesFolder') }}
                                                </span>
                                                <span class="ml-auto hidden items-center justify-center group-hover/more-case-studies:inline-flex">
                                                    <ArrowLoop class="h-3 w-3 flex-shrink-0 text-neutral-900 dark:text-white" />
                                                </span>
                                            </Link>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <div
                                class="absolute -right-12 -bottom-12 h-64 w-64 rounded-full bg-brand-400/10 blur-3xl transition-all duration-700 group-hover:bg-brand-400/20"
                            ></div>
                        </div>
                    </div>

                    <!-- About -->
                    <div
                        ref="profileRef"
                        v-motion
                        :initial="fadeUpMotion.initial"
                        :visible-once="{
                            ...fadeUpMotion.visibleOnce,
                            transition: { ...fadeUpMotion.visibleOnce.transition, delay: 300 },
                        }"
                        class="glowing-card mobile-focus-glow group/card about-icon relative col-span-1 aspect-square overflow-visible rounded-2xl md:col-span-4 md:row-span-1 md:aspect-auto md:min-h-fit lg:aspect-square"
                    >
                        <div class="glows"></div>
                        <div
                            class="glowing-card-content relative h-full overflow-hidden rounded-2xl border border-neutral-200 p-4 transition-all duration-500 group-hover/card:border-brand-400/50 group-hover/card:shadow-xl dark:border-white/10"
                        >
                            <div class="absolute inset-0 z-0">
                                <img
                                    src="/img/daniel.webp"
                                    alt="Daniel Schmier"
                                    class="h-full w-full object-cover transition-all duration-500 group-hover/card:scale-110 group-hover/card:brightness-110 group-hover/card:contrast-125"
                                />
                                <div class="absolute inset-0 bg-neutral-900/60 dark:bg-neutral-900/70"></div>
                                <div
                                    class="absolute inset-0 opacity-0 transition-opacity duration-500 group-hover/card:opacity-100"
                                    style="
                                        background-image:
                                            repeating-linear-gradient(
                                                0deg,
                                                transparent,
                                                transparent 1px,
                                                rgba(0, 0, 0, 0.2) 1px,
                                                rgba(0, 0, 0, 0.2) 2px
                                            ),
                                            repeating-linear-gradient(
                                                90deg,
                                                transparent,
                                                transparent 1px,
                                                rgba(255, 255, 255, 0.15) 1px,
                                                rgba(255, 255, 255, 0.15) 2px
                                            );
                                        mix-blend-mode: hard-light;
                                        image-rendering: pixelated;
                                    "
                                ></div>
                            </div>

                            <Link href="/about" class="absolute inset-0 z-10" aria-label="Go to About page"></Link>
                            <div class="pointer-events-none relative z-20 flex h-full flex-row items-center justify-between gap-4">
                                <div class="flex h-full flex-col justify-between">
                                    <span
                                        class="flex size-12 items-center justify-center rounded-full bg-white/20 text-white backdrop-blur-sm dark:bg-white/10"
                                    >
                                        <lord-icon
                                            src="/icons/system-regular-8-account-hover-pinch.json"
                                            trigger="morph"
                                            target=".about-icon"
                                            style="width: 20px; height: 20px"
                                            class="current-color opacity-60 group-hover/card:opacity-100"
                                        >
                                        </lord-icon>
                                    </span>
                                    <div class="p-2">
                                        <h3 class="mb-1 font-sans text-xl font-bold text-white md:text-2xl">{{ t('home.navigation.aboutMe') }}</h3>
                                        <p class="line-clamp-2 text-xs text-white/80">{{ t('home.navigation.aboutDescription') }}</p>

                                        <button
                                            type="button"
                                            class="pointer-events-auto mt-2 flex items-center gap-1.5 text-xs text-white/60 transition-all hover:text-white"
                                            @click.stop="toggleCard"
                                        >
                                            <span class="hidden md:inline">{{ t('home.navigation.hoverToPreview') }}</span>
                                            <span class="inline md:hidden">{{ t('home.navigation.tapToPreview') }}</span>
                                            <ArrowLoop class="h-2.5 w-2.5" />
                                        </button>
                                    </div>
                                </div>
                            </div>

                            <!-- Full card preview modal -->
                            <div
                                class="pointer-events-auto absolute inset-0 z-30 flex flex-col rounded-2xl border border-teal-800/40 bg-teal-black/90 p-4 backdrop-blur-md transition-all ease-out md:p-8 md:duration-300 md:group-hover/card:delay-600 md:group-hover/card:duration-300"
                                :class="{
                                    'invisible opacity-0': !isCardOpen,
                                    'visible opacity-100': isCardOpen,
                                    'md:invisible md:opacity-0 md:group-hover/card:visible md:group-hover/card:opacity-100': true,
                                }"
                            >
                                <!-- Header -->
                                <div class="flex items-start gap-3">
                                    <img
                                        src="/img/daniel.webp"
                                        alt="Daniel Schmier"
                                        class="h-14 w-14 rounded-full border-2 border-teal-800/40 object-cover md:h-16 md:w-16"
                                    />
                                    <div class="flex-1">
                                        <h3 class="text-sm font-medium text-teal-100">Daniel Schmier</h3>
                                        <p class="text-xs text-teal-300/80">{{ t('home.profile.title') }}</p>
                                    </div>
                                </div>

                                <p class="mt-3 flex-1 text-xs leading-relaxed text-teal-50">
                                    {{ t('home.profile.description') }}
                                </p>

                                <!-- Info items -->
                                <div class="mt-3 space-y-1.5 border-t border-teal-800/40 pt-3">
                                    <div class="flex items-center gap-2 text-xs text-teal-200">
                                        <FontAwesomeIcon icon="fa-sharp fa-light fa-building" class="w-3.5 text-teal-400" />
                                        <span>{{ t('home.profile.coFounder') }}</span>
                                    </div>
                                    <div class="flex items-center gap-2 text-xs text-teal-300">
                                        <FontAwesomeIcon icon="fa-sharp fa-light fa-code-branch" class="w-3.5 text-teal-400" />
                                        <span>{{ t('home.profile.openSourceContributor') }}</span>
                                    </div>
                                    <div class="flex items-center gap-2 text-xs text-teal-300">
                                        <FontAwesomeIcon
                                            icon="fa-sharp fa-light fa-starfighter"
                                            class="w-3.5 cursor-pointer text-teal-400 transition-all duration-200 hover:scale-110"
                                            :class="{
                                                'starfighter-flying': isStarfighterFlying,
                                                'starfighter-bounce': !isStarfighterFlying && !isStarfighterCooldown,
                                            }"
                                            @click.stop="triggerStarfighterAnimation"
                                            @mouseenter="triggerStarfighterAnimation"
                                        />
                                        <span>{{ t('home.profile.starWarsEnthusiast') }}</span>
                                    </div>
                                </div>

                                <Link
                                    href="/about"
                                    class="group/learn-more mt-3 flex items-center gap-2 text-xs text-teal-300/80 transition-all duration-200 hover:text-teal-100"
                                >
                                    {{ t('home.navigation.learnMore') }}
                                    <ArrowLoop class="h-3 w-3" />
                                </Link>
                            </div>
                        </div>
                    </div>

                    <!-- Blog -->
                    <Link
                        v-motion
                        :initial="fadeUpMotion.initial"
                        :visible-once="{
                            ...fadeUpMotion.visibleOnce,
                            transition: { ...fadeUpMotion.visibleOnce.transition, delay: 400 },
                        }"
                        href="/blog"
                        class="glowing-card mobile-focus-glow blog-icon group relative col-span-1 overflow-visible rounded-2xl md:col-span-4"
                    >
                        <div class="glows"></div>
                        <div
                            class="glowing-card-content relative h-full overflow-hidden rounded-2xl border border-neutral-200 bg-white/100 p-4 backdrop-blur-md transition-all duration-500 group-hover:border-brand-400/50 group-hover:shadow-xl dark:border-white/10 dark:bg-neutral-900/50"
                        >
                            <div
                                class="absolute inset-0 z-0 bg-gradient-to-br from-brand-400/5 to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100"
                            ></div>
                            <div class="relative z-10 flex h-full flex-col justify-between">
                                <span
                                    class="flex size-12 items-center justify-center rounded-full bg-neutral-100 text-neutral-900 dark:bg-white/10 dark:text-white"
                                >
                                    <lord-icon
                                        src="/icons/system-regular-14-article-hover-article.json"
                                        trigger="morph"
                                        target=".blog-icon"
                                        style="width: 20px; height: 20px"
                                        class="current-color opacity-60 group-hover:opacity-100"
                                    >
                                    </lord-icon>
                                </span>
                                <div class="mt-8 p-2 md:mt-4">
                                    <h3 class="mb-1 font-sans text-xl font-bold text-neutral-900 md:text-2xl dark:text-white">
                                        {{ t('home.navigation.blog') }}
                                    </h3>
                                    <p class="line-clamp-2 text-xs text-neutral-600 dark:text-white/80">
                                        {{ t('home.navigation.blogDescription') }}
                                    </p>

                                    <!-- Blog Stats -->
                                    <div class="mt-8 space-y-3 font-mono text-xs">
                                        <!-- Total Posts -->
                                        <div class="flex items-center gap-2 text-neutral-600 dark:text-neutral-400">
                                            <span class="text-brand-400 dark:text-brand">~</span>
                                            <span class="text-neutral-500 dark:text-neutral-500">$</span>
                                            <span class="text-neutral-700 dark:text-neutral-300">blog</span>
                                            <span class="text-neutral-500 dark:text-neutral-500">--count</span>
                                        </div>
                                        <div class="ml-4 flex items-baseline gap-2">
                                            <span
                                                class="rounded bg-neutral-200 px-1.5 py-0.5 text-[10px] font-medium text-neutral-700 tabular-nums dark:bg-white/10 dark:text-neutral-300"
                                                >{{ blogStats.total }}</span
                                            >
                                            <span class="text-neutral-600 dark:text-neutral-400">{{
                                                blogStats.total === 1 ? 'article' : 'articles'
                                            }}</span>
                                        </div>

                                        <!-- Categories -->
                                        <div class="flex items-center gap-2 text-neutral-600 dark:text-neutral-400">
                                            <span class="text-brand-400 dark:text-brand-400">~</span>
                                            <span class="text-neutral-500 dark:text-neutral-500">$</span>
                                            <span class="text-neutral-700 dark:text-neutral-300">blog</span>
                                            <span class="text-neutral-500 dark:text-neutral-500">--categories</span>
                                        </div>
                                        <div class="ml-4 items-baseline space-y-1.5">
                                            <div
                                                v-for="cat in blogStats.categories"
                                                :key="cat.name"
                                                class="flex flex-row items-center justify-start gap-2"
                                            >
                                                <span
                                                    class="rounded bg-neutral-200 px-1.5 py-0.5 text-[10px] font-medium text-neutral-700 tabular-nums dark:bg-white/10 dark:text-neutral-300"
                                                    >{{ cat.count }}</span
                                                >
                                                <span class="text-neutral-600 dark:text-neutral-400">{{ t(`blog.categories.${cat.name}`) }}</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <div
                                class="absolute -right-12 -bottom-12 h-48 w-48 rounded-full bg-brand-400/10 blur-3xl transition-all duration-700 group-hover:bg-brand-400/20"
                            ></div>
                        </div>
                    </Link>

                    <!-- Past Work -->
                    <div
                        v-motion
                        :initial="fadeUpMotion.initial"
                        :visible-once="{
                            ...fadeUpMotion.visibleOnce,
                            transition: { ...fadeUpMotion.visibleOnce.transition, delay: 200 },
                        }"
                        class="glowing-card mobile-focus-glow past-work-icon group relative z-50 col-span-1 row-span-1 rounded-2xl md:col-span-6 md:row-span-1 lg:col-span-5"
                    >
                        <div class="glows"></div>
                        <div
                            class="glowing-card-content relative h-full rounded-2xl border border-neutral-200 bg-white/100 p-4 backdrop-blur-md transition-all duration-500 group-hover:border-brand-400/50 group-hover:shadow-2xl dark:border-white/10 dark:bg-neutral-900/50"
                        >
                            <div
                                class="absolute inset-0 z-0 rounded-2xl bg-gradient-to-br from-brand-400/5 to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100"
                            ></div>
                            <div class="relative z-10 flex h-full flex-col justify-between">
                                <Link href="/portfolio">
                                    <div class="flex items-start justify-between">
                                        <span
                                            class="flex size-12 items-center justify-center rounded-full bg-neutral-100 text-neutral-900 dark:bg-white/10 dark:text-white"
                                        >
                                            <lord-icon
                                                src="/icons/system-regular-178-work-hover-work.json"
                                                trigger="morph"
                                                target=".past-work-icon"
                                                style="width: 20px; height: 20px"
                                                class="current-color opacity-60 group-hover:opacity-100"
                                            >
                                            </lord-icon>
                                        </span></div
                                ></Link>
                                <div class="mt-8 p-2 md:mt-4">
                                    <Link href="/portfolio">
                                        <h3 class="mb-1 font-sans text-xl font-bold text-neutral-900 capitalize md:text-2xl dark:text-white">
                                            {{ t('home.navigation.pastWorkFolder') }}
                                        </h3></Link
                                    >

                                    <!-- Folder Directory Tree -->
                                    <div class="relative max-w-[300px] font-mono text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
                                        <!-- Past Work Folder (Main Level) -->
                                        <div class="relative mt-2">
                                            <div
                                                v-if="isPastWorkExpanded && pastWorkLinks.length > 0"
                                                class="absolute top-8 bottom-0 left-[13px] w-px bg-neutral-300 dark:bg-neutral-700"
                                            ></div>

                                            <button
                                                type="button"
                                                class="group/pastwork group mb-1 flex w-full cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-left transition-all hover:bg-neutral-100/50 hover:text-neutral-900 dark:hover:bg-white/5 dark:hover:text-white"
                                                @click="togglePastWork"
                                            >
                                                <FontAwesomeIcon
                                                    :icon="
                                                        isPastWorkExpanded
                                                            ? 'fa-sharp fa-light fa-chevron-down'
                                                            : 'fa-sharp fa-light fa-chevron-right'
                                                    "
                                                    class="h-3 w-3 flex-shrink-0 text-neutral-500 transition-transform"
                                                />
                                                <FontAwesomeIcon
                                                    :icon="isPastWorkExpanded ? 'fa-sharp fa-light fa-folder-open' : 'fa-sharp fa-light fa-folder'"
                                                    class="h-3.5 w-3.5 flex-shrink-0 text-neutral-500 transition-all duration-200 group-hover/pastwork:text-neutral-900 dark:text-neutral-500 dark:group-hover/pastwork:text-white"
                                                />
                                                <span class="leading-normal font-medium text-neutral-700 dark:text-neutral-300">{{
                                                    t('home.navigation.pastWorkFolder')
                                                }}</span>
                                            </button>

                                            <!-- Past Work Items -->
                                            <div v-if="isPastWorkExpanded" class="ml-6 space-y-0.5">
                                                <div class="flex w-full flex-row justify-start gap-12 pl-1">
                                                    <div class="flex flex-wrap gap-1">
                                                        <div
                                                            v-for="(link, index) in pastWorkLinks.slice(0, 4)"
                                                            :key="link.url"
                                                            class="past-work-column space-y-0.5"
                                                        >
                                                            <a
                                                                :href="link.url"
                                                                target="_blank"
                                                                class="link-with-thumbnail"
                                                                :class="{ 'is-active': activeThumbnailIndex === index }"
                                                                @click.prevent="toggleThumbnail(index)"
                                                            >
                                                                <div
                                                                    class="flex items-center gap-2 rounded px-1.5 py-1 text-neutral-500 transition-all hover:cursor-ne-resize hover:bg-neutral-100/50 hover:text-neutral-900 dark:text-neutral-500 dark:hover:bg-white/5 dark:hover:text-white"
                                                                >
                                                                    <FontAwesomeIcon
                                                                        icon="fa-sharp fa-light fa-browser"
                                                                        class="h-3 w-3 flex-shrink-0 text-neutral-500 transition-all duration-200 group-hover/project:text-neutral-900 dark:text-neutral-500 dark:group-hover/project:text-white"
                                                                    />
                                                                    <span class="truncate leading-normal">{{ link.label }}</span>
                                                                    <span
                                                                        class="ml-auto hidden items-center justify-center group-hover/project:inline-flex"
                                                                        ><FontAwesomeIcon
                                                                            icon="fa-sharp fa-light fa-arrow-up-right"
                                                                            class="h-3 w-3 flex-shrink-0 text-neutral-900 dark:text-white"
                                                                    /></span>
                                                                    <div
                                                                        class="thumbnail-preview-wrapper past-work-column"
                                                                        :class="{ 'is-active': activeThumbnailIndex === index }"
                                                                    >
                                                                        <img
                                                                            class="thumbnail-preview"
                                                                            :src="link.image"
                                                                            :alt="link.alt"
                                                                            width="300"
                                                                            height="300"
                                                                        />
                                                                    </div>
                                                                </div>
                                                            </a>
                                                        </div>
                                                        <div
                                                            v-for="(link, index) in pastWorkLinks.slice(4)"
                                                            :key="link.url"
                                                            class="past-work-column space-y-0.5"
                                                        >
                                                            <a
                                                                :href="link.url"
                                                                target="_blank"
                                                                class="link-with-thumbnail"
                                                                :class="{ 'is-active': activeThumbnailIndex === index + 4 }"
                                                                @click.prevent="toggleThumbnail(index + 4)"
                                                            >
                                                                <div
                                                                    class="flex items-center gap-2 rounded px-1.5 py-1 text-neutral-500 transition-all hover:cursor-ne-resize hover:bg-neutral-100/50 hover:text-neutral-900 dark:text-neutral-500 dark:hover:bg-white/5 dark:hover:text-white"
                                                                >
                                                                    <FontAwesomeIcon
                                                                        icon="fa-sharp fa-light fa-browser"
                                                                        class="h-3 w-3 flex-shrink-0 text-neutral-500 transition-all duration-200 group-hover/project:text-neutral-900 dark:text-neutral-500 dark:group-hover/project:text-white"
                                                                    />
                                                                    <span class="truncate leading-normal">{{ link.label }}</span>
                                                                    <span
                                                                        class="ml-auto hidden items-center justify-center group-hover/project:inline-flex"
                                                                        ><FontAwesomeIcon
                                                                            icon="fa-sharp fa-light fa-arrow-up-right"
                                                                            class="h-3 w-3 flex-shrink-0 text-neutral-900 dark:text-white"
                                                                    /></span>
                                                                    <div
                                                                        class="thumbnail-preview-wrapper past-work-column"
                                                                        :class="{ 'is-active': activeThumbnailIndex === index + 4 }"
                                                                    >
                                                                        <img
                                                                            class="thumbnail-preview"
                                                                            :src="link.image"
                                                                            :alt="link.alt"
                                                                            width="300"
                                                                            height="300"
                                                                        />
                                                                    </div>
                                                                </div>
                                                            </a>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <div class="pointer-events-none absolute inset-0 z-0 overflow-hidden rounded-2xl">
                                <div
                                    class="absolute -right-12 -bottom-12 h-64 w-64 rounded-full bg-brand-400/10 blur-3xl transition-all duration-700 group-hover:bg-brand-400/20"
                                ></div>
                            </div>
                        </div>
                    </div>

                    <!-- Playground -->
                    <Link
                        v-motion
                        :initial="fadeUpMotion.initial"
                        :visible-once="{
                            ...fadeUpMotion.visibleOnce,
                            transition: { ...fadeUpMotion.visibleOnce.transition, delay: 500 },
                        }"
                        href="/playground"
                        class="glowing-card mobile-focus-glow playground-icon group relative col-span-1 overflow-visible rounded-2xl md:col-span-6 lg:col-span-7"
                    >
                        <div class="glows"></div>
                        <div
                            class="glowing-card-content relative h-full overflow-hidden rounded-2xl border border-neutral-200 bg-white/100 transition-all duration-500 group-hover:border-brand-400/50 group-hover:shadow-xl dark:border-white/10 dark:bg-neutral-900/50"
                        >
                            <div class="relative z-10 flex h-full min-h-0 flex-col justify-between p-4 transition-opacity duration-300">
                                <div class="flex items-start justify-between">
                                    <span
                                        class="flex size-12 items-center justify-center rounded-full bg-neutral-100 text-neutral-900 dark:bg-white/10 dark:text-white"
                                    >
                                        <lord-icon
                                            src="/icons/system-regular-166-science-hover-science.json"
                                            trigger="morph"
                                            target=".playground-icon"
                                            style="width: 20px; height: 20px"
                                            class="current-color opacity-60 group-hover:opacity-100"
                                        >
                                        </lord-icon>
                                    </span>
                                </div>

                                <div class="mt-8 p-2 md:mt-4">
                                    <div>
                                        <h3 class="mb-1 font-sans text-xl font-bold text-neutral-900 capitalize md:text-2xl dark:text-white">
                                            {{ t('home.navigation.playground') }}
                                        </h3>
                                        <p class="line-clamp-2 text-xs text-neutral-600 dark:text-white/80">
                                            {{ t('home.navigation.playgroundDescription') }}
                                        </p>
                                    </div>

                                    <div class="mt-8 overflow-hidden">
                                        <IDEPreview />
                                    </div>
                                </div>
                            </div>
                        </div>
                    </Link>

                    <!-- Showreel -->
                    <ShowreelTile
                        v-motion
                        :initial="fadeUpMotion.initial"
                        :visible-once="{
                            ...fadeUpMotion.visibleOnce,
                            transition: { ...fadeUpMotion.visibleOnce.transition, delay: 200 },
                        }"
                    />
                </div>
            </div>
        </section>

        <!-- Latest Articles -->
        <section v-if="latestPosts.length > 0">
            <div class="mb-4 flex items-end justify-between border-b border-neutral-200 pb-4 dark:border-white/10">
                <h3 class="font-sans text-xl font-bold text-neutral-900 md:text-2xl dark:text-white">
                    {{ t('home.navigation.latestPosts') }}
                </h3>
                <Link
                    href="/blog"
                    class="group flex items-center gap-2 text-sm text-neutral-500 transition-colors hover:text-neutral-900 dark:hover:text-white"
                >
                    {{ t('blog.filters.all') }}
                    <ArrowLoop class="h-3 w-3" />
                </Link>
            </div>
            <div class="flex flex-col gap-2">
                <Link
                    v-for="post in latestPosts"
                    :key="post.slug"
                    :href="`/blog/${post.category[0].toLowerCase()}/${post.slug}`"
                    :class="`post-link-${post.slug}`"
                    class="group relative flex items-center gap-4 overflow-hidden rounded-xl border border-transparent bg-brand-50/10 p-3 transition-all hover:border-brand-400/50 hover:shadow-lg dark:bg-brand-950/50 dark:hover:border-brand-400/50"
                >
                    <!-- Hover Gradient Overlay -->
                    <div
                        class="absolute inset-0 z-0 bg-gradient-to-br from-brand-400/5 to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100"
                    ></div>

                    <div
                        class="relative z-10 flex size-12 flex-shrink-0 items-center justify-center rounded-lg border border-neutral-200 bg-neutral-100 text-neutral-400 dark:border-white/10 dark:bg-white/5 dark:text-neutral-500"
                    >
                        <lord-icon
                            :src="getCategoryIcon(post.category[0])"
                            trigger="hover"
                            :target="`.post-link-${post.slug}`"
                            class="current-color size-5 opacity-60 group-hover:opacity-100"
                        />
                    </div>

                    <div class="relative z-10 flex flex-1 flex-col gap-0.5">
                        <span class="font-medium text-neutral-900 transition-colors group-hover:text-brand-400 dark:text-white">
                            {{ post.title }}
                        </span>
                        <div class="flex items-center gap-2 text-xs text-neutral-500">
                            <span>{{ formatDate(post.date, 'list', locale) }}</span>
                        </div>
                    </div>

                    <div class="relative z-10 hidden items-center gap-4 md:flex md:flex-col md:items-end md:gap-1.5">
                        <span
                            class="cursor-default rounded-full border border-neutral-200 bg-neutral-100 px-3 py-1 text-[10px] text-neutral-600 transition-colors hover:border-neutral-300 hover:text-neutral-900 dark:border-neutral-800 dark:bg-neutral-900/50 dark:text-neutral-300 dark:hover:border-neutral-600 dark:hover:text-white"
                        >
                            {{ t(`blog.categories.${post.category[0]}`) }}
                        </span>
                        <span class="text-xs text-neutral-500">{{ post.readingTime }} {{ t('blog.readingTime') }}</span>
                    </div>
                </Link>
            </div>
        </section>

        <section class="flex h-full min-h-fit flex-col justify-end [@media(max-height:680px)]:gap-y-4">
            <FooterArea @language-switched="onFooterLanguageSwitched" :is-landing-page="true" />
        </section>
    </div>
</template>

<style>
/* Glowing Card Effect */
@property --start {
    syntax: '<number>';
    inherits: true;
    initial-value: 0;
}

.glowing-card--container {
    --spread: 60;
    --blur: 16;
    --gradient: linear-gradient(90deg, oklch(0.683 0.12 173.63) 0%, oklch(0.759 0.134 173.76) 50%, oklch(0.683 0.12 173.63) 100%);
}

.glowing-card {
    --active: 0.15;
    --start: 0;
    position: relative;
    will-change: transform;
    transform: translateZ(0);
    backface-visibility: hidden;
    perspective: 1000px;
}

.glowing-card:is(:hover, :focus-visible) {
    z-index: 2;
}

.glows {
    pointer-events: none;
    position: absolute;
    inset: 0;
    filter: blur(calc(var(--blur) * 1px));
    transform: translateZ(0);
    backface-visibility: hidden;
    perspective: 1000px;
    z-index: 0;
    border-radius: inherit;
}

.glows::after,
.glows::before {
    content: '';
    background: var(--gradient);
    background-attachment: fixed;
    position: absolute;
    inset: -5px;
    border: 6px solid transparent;
    border-radius: inherit;
    mask:
        linear-gradient(#0000, #0000),
        conic-gradient(from calc((var(--start) - (var(--spread) * 0.5)) * 1deg), #000 0deg, #fff, #0000 calc(var(--spread) * 1deg));
    -webkit-mask:
        linear-gradient(#0000, #0000),
        conic-gradient(from calc((var(--start) - (var(--spread) * 0.5)) * 1deg), #000 0deg, #fff, #0000 calc(var(--spread) * 1deg));
    mask-composite: intersect;
    -webkit-mask-composite: source-in;
    mask-clip: padding-box, border-box;
    -webkit-mask-clip: padding-box, border-box;
    opacity: var(--active);
    transition: opacity 1s;
}

.glowing-card::before {
    position: absolute;
    inset: 0;
    border: 1px solid transparent;
    content: '';
    pointer-events: none;
    background: rgb(255 255 255 / 0.1);
    background-attachment: fixed;
    border-radius: inherit;
    z-index: 1;
    mask:
        linear-gradient(#0000, #0000),
        conic-gradient(
            from calc(((var(--start) + (var(--spread) * 0.25)) - (var(--spread) * 1.5)) * 1deg),
            hsla(24, 100%, 53%, 0.15) 0deg,
            white,
            hsla(24, 100%, 53%, 0.15) calc(var(--spread) * 2.5deg)
        );
    -webkit-mask:
        linear-gradient(#0000, #0000),
        conic-gradient(
            from calc(((var(--start) + (var(--spread) * 0.25)) - (var(--spread) * 1.5)) * 1deg),
            hsla(24, 100%, 53%, 0.15) 0deg,
            white,
            hsla(24, 100%, 53%, 0.15) calc(var(--spread) * 2.5deg)
        );
    mask-clip: padding-box, border-box;
    -webkit-mask-clip: padding-box, border-box;
    mask-composite: intersect;
    -webkit-mask-composite: source-in;
    opacity: var(--active);
    transition: opacity 1s;
}

.glowing-card::after {
    content: '';
    pointer-events: none;
    position: absolute;
    background: var(--gradient);
    background-attachment: fixed;
    opacity: var(--active, 0);
    transition: opacity 1s;
    inset: 0;
    border: 1px solid transparent;
    border-radius: inherit;
    z-index: 1;
    mask:
        linear-gradient(#0000, #0000),
        conic-gradient(
            from calc(((var(--start) + (var(--spread) * 0.25)) - (var(--spread) * 0.5)) * 1deg),
            #0000 0deg,
            oklch(0.683 0.12 173.63),
            #0000 calc(var(--spread) * 0.5deg)
        );
    -webkit-mask:
        linear-gradient(#0000, #0000),
        conic-gradient(
            from calc(((var(--start) + (var(--spread) * 0.25)) - (var(--spread) * 0.5)) * 1deg),
            #0000 0deg,
            oklch(0.683 0.12 173.63),
            #0000 calc(var(--spread) * 0.5deg)
        );
    filter: brightness(1.5);
    mask-clip: padding-box, border-box;
    -webkit-mask-clip: padding-box, border-box;
    mask-composite: intersect;
    -webkit-mask-composite: source-in;
}

.glowing-card::before,
.glowing-card::after {
    transform: translateZ(0);
    backface-visibility: hidden;
    perspective: 1000px;
}

@media (max-width: 990px) {
    .glowing-card {
        --active: 0;
        --start: 0;
    }

    .glows::after,
    .glows::before {
        display: none;
    }

    .glowing-card::before,
    .glowing-card::after {
        display: none;
    }

    .mobile-focus-glow .glowing-card-content {
        position: relative;
        overflow: hidden;
        transition:
            border-color 0.3s ease,
            box-shadow 0.3s ease;
    }

    .mobile-focus-glow .glowing-card-content::after {
        content: '';
        position: absolute;
        inset: -1px;
        border-radius: inherit;
        padding: 1px;
        background: linear-gradient(135deg, oklch(0.683 0.12 173.63 / 0.3) 0%, transparent 50%, oklch(0.683 0.12 173.63 / 0.1) 100%);
        -webkit-mask:
            linear-gradient(#fff 0 0) content-box,
            linear-gradient(#fff 0 0);
        mask:
            linear-gradient(#fff 0 0) content-box,
            linear-gradient(#fff 0 0);
        -webkit-mask-composite: xor;
        mask-composite: exclude;
        pointer-events: none;
        opacity: 0.4;
        transition:
            opacity 0.3s ease,
            background 0.3s ease;
        z-index: 1;
    }

    .mobile-focus-glow:active .glowing-card-content,
    .mobile-focus-glow:focus-within .glowing-card-content {
        box-shadow:
            0 0 20px oklch(0.683 0.12 173.63 / 0.15),
            0 0 40px oklch(0.683 0.12 173.63 / 0.1);
        border: 1px solid oklch(0.683 0.12 173.63 / 0.5);
    }

    .mobile-focus-glow:active .glowing-card-content::after,
    .mobile-focus-glow:focus-within .glowing-card-content::after {
        opacity: 1;
        background: linear-gradient(
            135deg,
            oklch(0.683 0.12 173.63 / 0.5) 0%,
            oklch(0.683 0.12 173.63 / 0.2) 50%,
            oklch(0.683 0.12 173.63 / 0.3) 100%
        );
    }
}
</style>

<style scoped>
@keyframes fa-bounce {
    0% {
        transform: scale(1) translateY(0);
    }
    10% {
        transform: scale(1.05, 0.96) translateY(0);
    }
    30% {
        transform: scale(0.96, 1.05) translateY(-0.28em);
    }
    50% {
        transform: scale(1.025, 0.98) translateY(0);
    }
    57% {
        transform: scale(1) translateY(-0.06em);
    }
    64% {
        transform: scale(1) translateY(0);
    }
    100% {
        transform: scale(1) translateY(0);
    }
}

.starfighter-bounce {
    animation-name: fa-bounce;
    animation-delay: 0s;
    animation-direction: normal;
    animation-duration: 1s;
    animation-iteration-count: infinite;
    animation-timing-function: cubic-bezier(0.28, 0.84, 0.42, 1);
    filter: drop-shadow(0 0 4px rgba(34, 211, 238, 0.3));
    transition: filter 0.3s ease;
}

.starfighter-bounce:hover {
    filter: drop-shadow(0 0 8px rgba(34, 211, 238, 0.6));
}

@keyframes starfighterFlyAway {
    0% {
        transform: translateX(0) translateY(0) rotate(0deg) scale(1);
        opacity: 1;
    }
    10% {
        transform: translateX(8px) translateY(-4px) rotate(6deg) scale(1.05);
        opacity: 0.95;
    }
    20% {
        transform: translateX(16px) translateY(-8px) rotate(12deg) scale(1.1);
        opacity: 0.9;
    }
    30% {
        transform: translateX(24px) translateY(-12px) rotate(18deg) scale(1.15);
        opacity: 0.85;
    }
    40% {
        transform: translateX(32px) translateY(-16px) rotate(24deg) scale(1.2);
        opacity: 0.8;
    }
    50% {
        transform: translateX(40px) translateY(-20px) rotate(30deg) scale(1.25);
        opacity: 0.75;
    }
    60% {
        transform: translateX(48px) translateY(-24px) rotate(36deg) scale(1.3);
        opacity: 0.7;
    }
    70% {
        transform: translateX(56px) translateY(-28px) rotate(42deg) scale(1.35);
        opacity: 0.6;
    }
    80% {
        transform: translateX(64px) translateY(-32px) rotate(48deg) scale(1.4);
        opacity: 0.45;
    }
    90% {
        transform: translateX(72px) translateY(-36px) rotate(54deg) scale(1.45);
        opacity: 0.25;
    }
    100% {
        transform: translateX(80px) translateY(-40px) rotate(60deg) scale(1.5);
        opacity: 0;
    }
}

@keyframes starfighterTrail {
    0% {
        opacity: 0;
        transform: scale(0);
    }
    5% {
        opacity: 0.3;
        transform: scale(0.3);
    }
    10% {
        opacity: 0.6;
        transform: scale(0.6);
    }
    15% {
        opacity: 0.8;
        transform: scale(0.8);
    }
    20% {
        opacity: 1;
        transform: scale(1);
    }
    25% {
        opacity: 0.9;
        transform: scale(1.1);
    }
    30% {
        opacity: 0.8;
        transform: scale(1.2);
    }
    40% {
        opacity: 0.7;
        transform: scale(1.3);
    }
    50% {
        opacity: 0.6;
        transform: scale(1.4);
    }
    60% {
        opacity: 0.5;
        transform: scale(1.5);
    }
    70% {
        opacity: 0.4;
        transform: scale(1.6);
    }
    80% {
        opacity: 0.3;
        transform: scale(1.7);
    }
    90% {
        opacity: 0.15;
        transform: scale(1.8);
    }
    100% {
        opacity: 0;
        transform: scale(2);
    }
}

.starfighter-flying {
    animation: starfighterFlyAway 1s cubic-bezier(0.25, 0.46, 0.45, 0.94) forwards !important;
    position: relative;
}

.starfighter-flying::after {
    content: '';
    position: absolute;
    top: 50%;
    left: 50%;
    width: 4px;
    height: 4px;
    background: radial-gradient(circle, #22d3ee 0%, transparent 70%);
    border-radius: 50%;
    animation: starfighterTrail 1s cubic-bezier(0.25, 0.46, 0.45, 0.94) forwards;
    pointer-events: none;
}
</style>
