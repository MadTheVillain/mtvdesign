# Search Field

A pill search field: search icon, input, key hint, clear button. Pressing the focus key (default `/`) anywhere on the page focuses it, unless you are typing in another field. `Esc` clears, and `Esc` on an empty field blurs it. `Enter` calls onSearch (ignored while an IME is composing).

## When to use
- Filtering a list live, or a page level search. Pair it with a result list under it.

## When not to use
- A multi line prompt box. A search that needs filters (add chips beside it).

## Where
`components/search-field/SearchField.tsx`. Copy that one file and `tokens/tokens.css`.

## Props
| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| value | string | required | controlled |
| onChange | (value) => void | required | called on every key and on clear |
| onSearch | (value) => void | none | called on Enter |
| placeholder | string | Search | |
| hints | { focus?, clear? } | { "/", "Esc" } | text of the two kbd hints, focus also sets the global key |
| label | string | Search | aria-label of the input |

## Exact values
- Height 48 px, pill, `--ql-surface-2` with the sheen, ring `--ql-ring`.
- Focus: ring becomes `0 0 0 2px var(--ql-focus)` (focus-within), 160 ms.
- Icon 18 px `--ql-text-3`. Input 14 px weight 520 (16 px under 900 px so iOS does not zoom).
- Forced colors: the focus state gets a 2 px `Highlight` outline.
- Kbd: min 22 x 22, radius 6, 11 px weight 600, `--ql-text-2` on `--ql-surface-3`, 1 px `--ql-hairline` ring.
- The focus hint shows when the field is empty and not focused. The clear hint shows when focused with text.
- Clear button: 44 x 44 circle, 16 px X icon, hover `--ql-surface-3`.

## States
empty, focused, filled, filled and focused. The demo also shows a "Nothing matches" state for an empty result, which is the consumer's job.

## Reduced motion
No transitions, no press scale.

## Rules to rebuild
1. The global key listener must skip events from inputs, textareas, selects and editable content, and must ignore modifier keys.
2. Hints are aria-hidden. Expose the shortcut with aria-keyshortcuts.
3. The native search cancel button is hidden, the custom clear button replaces it and returns focus to the input.
4. Keep the field a controlled input. The parent owns the value.
