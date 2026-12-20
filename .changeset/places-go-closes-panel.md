---
"@ifloom/plugin-places": patch
---

Fixed: walking to another location with `places/go` closes a panel left open, such as a vendor's counter or the wardrobe, so a UI that draws panels beside the story no longer shows one from the location the player left. A location's `arrive` can still open one.
