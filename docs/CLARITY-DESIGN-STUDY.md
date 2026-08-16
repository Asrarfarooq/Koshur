# Clarity design study for Koshur

Updated: 2026-08-15

This study treats [SchroederNathan/clarity](https://github.com/SchroederNathan/clarity) as a product-design reference, not a theme to copy. Clarity is MIT-licensed, but Koshur should remain recognizably its own product: forest rather than blue, writing rather than practice metrics, and Kashmiri typography as the visual center.

## Why the reference feels finished

Clarity's polish comes less from any single effect than from discipline across the whole system:

- one semantic color map for surfaces, fills, text, lines, status, and artwork;
- a 4-point spacing grid with 20-point card padding and 16-point screen rhythm;
- a small radius scale, with continuous corners and capsules reserved for controls;
- a named type ramp instead of local font-size decisions;
- section headers that repeat the same title/subtitle relationship;
- one visually dominant action per card;
- a scrolling narrative: greeting, useful primary surface, recommendations, then history;
- native-feeling feedback through haptics, press response, and restrained entrance motion;
- bottom navigation that is compact, reachable, and visually separate from content.

The source is unusually explicit about these choices. Its constants document the role of every color, spacing value, radius, type step, and motion duration. That internal clarity is a major reason the interface avoids the assembled-from-components feeling.

## Reference system

### Composition

The home screen uses 20-point horizontal padding and a single vertical scroll. A large greeting and small header actions establish the top level. Each later section is introduced by the same title/subtitle component. Cards are allowed to be large, but their contents are quiet and have one job.

The card carousel reveals adjacent content at the edge. That makes horizontal movement discoverable without arrows or instructional labels. The floating tab bar contracts while scrolling, keeping the navigation available without permanently consuming the lower screen.

### Typography

Clarity uses SF Pro Rounded in five bundled weights. Its ramp follows native iOS proportions: a 34-point large title, 22-point section title, 17-point headline/body, and 13-point metadata. Weight comes from real font faces rather than synthesized `fontWeight` values.

Koshur uses Instrument Sans for the interface instead of copying Apple's font files. It has a similarly direct, friendly geometry and is licensed for cross-platform bundling. Noto Nastaliq Urdu remains mandatory for Kashmiri. Display Kashmiri must be given enough line height for marks and descending forms; it cannot be forced into the Latin metrics.

### Color and surfaces

Clarity's light theme uses a cool gray `#F4F4F6` canvas, white cards, near-black actions, quiet gray text, and blue only as an accent. Koshur translates that contrast structure to a warm-neutral canvas, white document surfaces, forest primary ink, and saffron as a sparse signal.

The important transfer is semantic—not literal color values:

| Role | Clarity behavior | Koshur adaptation |
| --- | --- | --- |
| Canvas | low-contrast cool gray | warm gray `#F3F3F1` |
| Raised surface | white | white, especially for document content |
| Primary action | near-black capsule | forest capsule |
| Supporting fill | pale neutral gray | pale neutral or gray-green |
| Accent | system blue | saffron for language/caret details |
| Voice state | semantic status color | muted earthen rose, never generic AI purple |

### Shape

Clarity deliberately reduced an inconsistent set of card radii to two useful sizes: 28 for compact cards and 36 for hero cards. Koshur adopts that hierarchy for the library and creation surfaces. Small editor controls stay between 8 and 12; only committing actions and the mobile tab bar are capsules.

### Icons

Clarity uses rounded Hugeicons Pro with consistent solid/stroke roles. Koshur keeps Lucide because it is already cross-platform, open, and tree-shaken in the project. The improvement is systemic: 19–20 point icons, roughly 2-point strokes, padded icon beds, and labels where an unfamiliar action needs one. Decorative icons are avoided.

### Motion and touch

Clarity centralizes motion at approximately 150 ms for feedback, 250 ms for entry/exit, and 400 ms for large surfaces. It uses spring motion for the tab highlight and haptic feedback on committing actions. Koshur adopts the behavior model but does not add animation simply to advertise that the screen has loaded. Current press scale/opacity and iOS haptics communicate action; richer navigation transitions can arrive with Expo Router.

### Native behavior

Clarity is built around Expo Router, safe-area-aware scrolling, headless tabs, Reanimated, and optional liquid glass. Koshur currently has a deliberately smaller state-driven shell because the technical proof is focused on Tiptap and offline persistence. The redesign does not pull the entire editor into a web surface: React Native owns navigation and library UI, while only the rich-text page and Kashmiri keyboard remain in the Expo DOM component.

## Applied to Koshur

### Home/library

- Replaced the desktop-dashboard/sidebar composition with one centered, responsive reading column.
- Replaced the marketing-style hero and repeated feature cards with two direct creation surfaces: write and dictate.
- Added the adjacent-card peek on phones so the second input mode is discoverable.
- Changed recent documents from poster-like thumbnails to a quiet, native list with title, recency, word count, and Kashmiri preview.
- Added a compact floating three-action bar on phones, following the reference's reachability and density rather than duplicating its glass implementation.
- Kept a dedicated language card so Unicode and offline promises are visible product qualities, not hidden technical claims.

### Editor

- Turned the format toolbar and input status into contained floating surfaces.
- Increased the writing page radius and removed unnecessary hard borders.
- Standardized circular utility actions and capsule-shaped committing actions.
- Kept the page visually dominant and the keyboard synchronous with the editor selection.
- Preserved `lang="ks"`, RTL direction, Noto Nastaliq, autosave, and U+0620 Kashmiri Yeh.

## Intentionally not copied

- Clarity's logo, blue palette, artwork gradients, SF Pro font files, Hugeicons Pro assets, practice scores, and analytics metaphors.
- Liquid glass as a default visual treatment. It is platform-specific and should be progressive enhancement, not the identity.
- Decorative progress rings. Koshur has no honest metric for a new user yet; inventing one would make the product feel less trustworthy.
- A tab or dashboard for every possible future feature. Search, favorites, sync, and export should only become permanent navigation when their workflows exist.

## Next frontend steps

1. Move the state-driven routes to Expo Router when document CRUD adds multiple real screens.
2. Add accessible search, sorting, rename, favorite, and recoverable-delete sheets.
3. Add Reanimated screen continuity and tab-highlight motion after navigation is real.
4. Test font metrics, keyboard height, touch targets, and safe areas on physical iOS and Android devices.
5. Add dark-theme tokens only after the light writing experience passes Kashmiri typography review.

## Sources

- [Clarity repository and README](https://github.com/SchroederNathan/clarity)
- [Clarity design tokens](https://github.com/SchroederNathan/clarity/tree/main/constants)
- [Clarity UI components](https://github.com/SchroederNathan/clarity/tree/main/components)
- [Expo SDK 57 documentation](https://docs.expo.dev/versions/v57.0.0/)

