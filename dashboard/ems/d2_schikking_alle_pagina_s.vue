<!-- Node-RED ui-template node "D2 schikking (alle pagina's)" (id d2_masonry) -->
<template><div style="display:none"></div></template>
<script>
export default {
    mounted() {
        // D2 masonry: groups keep their width (6 = 1/4, 12 = 1/2 of a laptop screen) but each group is only
        // as tall as its content; the next group moves up into free space (like the old dashboard).
        // Works on the page grid of Dashboard 2.0: rows of 4 px, every group spans ceil(height / 4) rows.
        (function () {
            if (window.__d2masonry) return;
            window.__d2masonry = true;
            const ROW = 4;
            const apply = () => {
                document.querySelectorAll('.nrdb-layout--grid').forEach(g => {
                    const gap = parseFloat(getComputedStyle(g).getPropertyValue('--group-gap')) || 10;
                    g.style.setProperty('display', 'grid', 'important');
                    g.style.gridAutoRows = ROW + 'px';
                    g.style.gridAutoFlow = 'row dense';
                    g.style.rowGap = '0px';
                    g.style.alignItems = 'start';
                    [...g.children].forEach(c => {
                        if (!c.classList.contains('nrdb-ui-group')) return;
                        c.style.alignSelf = 'start';
                        c.style.margin = '0';
                        const h = c.getBoundingClientRect().height;
                        const span = Math.max(1, Math.ceil((h + gap) / ROW));
                        if (c.style.gridRowEnd !== 'span ' + span) c.style.gridRowEnd = 'span ' + span;
                    });
                });
            };
            let pending = false;
            const schedule = () => { if (!pending) { pending = true; requestAnimationFrame(() => { pending = false; apply(); }); } };
            const ro = new ResizeObserver(schedule);
            const watch = () => {
                document.querySelectorAll('.nrdb-ui-group').forEach(c => { if (!c.__d2ro) { c.__d2ro = true; ro.observe(c); } });
                schedule();
            };
            new MutationObserver(watch).observe(document.body, { childList: true, subtree: true });
            window.addEventListener('resize', schedule);
            watch();
        })();
    }
};
</script>

