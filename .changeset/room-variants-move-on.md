---
"@ifloom/engine": patch
---

Fixed: a `variants` block in a room, such as a location's body, deals its next line when the player comes back to the room or a turn ends in it. It used to show one line all turn, and `order` never got past the first. The words stay the same while the player is in the room.
