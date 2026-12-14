# Markdown Editor

About: Formatting Markdown in Daily's rich text editors.

## slash-menu-groups

The slash menu visually separates related groups of commands, including task properties where available, text styles and lists. Separators appear only between visible groups and are never selectable.
Why: Grouping helps people find a command quickly without adding stops to keyboard navigation.
Done: Open the slash menu and move across a separator with the arrow keys -> selection moves directly to the next command and Enter runs it. Filter to a single group -> no separators remain.

## block-formatting

In the slash menu, Paragraph turns the current text block into a paragraph and keeps inline styles and links. Clear Formatting turns the whole current block into a plain paragraph, removing inline styles and links while keeping their text. Both commands leave surrounding blocks untouched.
The compact selection toolbar keeps its existing controls. Its Clear Formatting removes inline formatting only from the selection, even when the selection spans the entire text of a heading.
Why: Writers can remove a heading while keeping emphasis, reset a whole block, or clean up just a few words.
Done: Use Paragraph in a heading containing bold, italic and linked text -> the heading becomes a paragraph with the same emphasis and working link.
Done: Use slash-menu Clear Formatting midway through that heading -> text on both sides of the cursor becomes plain paragraph text, including the link label. The adjacent formatted paragraph is unchanged.
Done: Select all the heading text and use the toolbar's Clear Formatting -> the inline styles and link disappear and the heading level remains. The toolbar has no extra block controls.
