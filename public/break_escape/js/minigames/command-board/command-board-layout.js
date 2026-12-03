/**
 * The board's markup. `statusOnly` (commandBoard.statusOnly: true) is a board with nothing to post
 * to: no timeline column and no LOG ACTION / POST bar, the status list across the full width.
 * Anything else is the full board, unchanged.
 */
export function commandBoardLayoutHtml(statusOnly = false) {
    const timeline = statusOnly ? '' : `
                    <section class="cb-timeline-col">
                        <div class="cb-section-title">INCIDENT TIMELINE</div>
                        <div class="cb-section-subtitle">Updates as the incident develops</div>
                        <div class="cb-timeline-list" id="cb-timeline-list"></div>
                    </section>`;
    const bar = statusOnly ? '' : `
                <div class="cb-entry-bar">
                    <input id="cb-manual-input" class="cb-entry-input" type="text" maxlength="200" placeholder="LOG ACTION" />
                    <button id="cb-manual-post" class="cb-post-btn" type="button">POST</button>
                </div>`;
    return `
            <div class="cb-panel pixel-scroll${statusOnly ? ' cb-status-only' : ''}" id="cb-panel">
                <div class="cb-body pixel-scroll">${timeline}
                    <section class="cb-status-col">
                        <div class="cb-header" id="cb-header">
                            <div class="cb-section-title">SYSTEM STATUS</div>
                            <div class="cb-header-right">
                                <div class="cb-status-dots" id="cb-status-dots">
                                    <span class="cb-status-dot dot-1"></span>
                                    <span class="cb-status-dot dot-2"></span>
                                    <span class="cb-status-dot dot-3"></span>
                                </div>
                                <div class="cb-clock" id="cb-clock">00:00</div>
                            </div>
                        </div>
                        <div class="cb-status-list pixel-scroll" id="cb-status-list"></div>
                    </section>
                </div>${bar}
            </div>
        `;
}
