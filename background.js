// Listen for download events
chrome.downloads.onCreated.addListener((downloadItem) => {
    console.log('Download started:', downloadItem);
});

chrome.downloads.onChanged.addListener((downloadDelta) => {
    if (downloadDelta.state && downloadDelta.state.current === 'complete') {
        console.log('Download completed:', downloadDelta);
    }
});

// Keep extension alive
chrome.runtime.onInstalled.addListener(() => {
    console.log('Download Manager extension installed');
});