document.addEventListener('DOMContentLoaded', async () => {
    // Load saved settings
    const settings = await chrome.storage.sync.get({
        autoRefresh: true,
        itemsPerPage: 20,
        defaultSort: 'startTime'
    });

    document.getElementById('autoRefresh').checked = settings.autoRefresh;
    document.getElementById('itemsPerPage').value = settings.itemsPerPage;
    document.getElementById('defaultSort').value = settings.defaultSort;

    // Save settings
    document.getElementById('saveSettings').addEventListener('click', async () => {
        const newSettings = {
            autoRefresh: document.getElementById('autoRefresh').checked,
            itemsPerPage: parseInt(document.getElementById('itemsPerPage').value),
            defaultSort: document.getElementById('defaultSort').value
        };

        await chrome.storage.sync.set(newSettings);
        alert('Settings saved!');
    });
});