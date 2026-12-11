document.addEventListener('DOMContentLoaded', () => {
    const flowerContainer = document.getElementById('flower-container');
    
    // Start spinning automatically
    flowerContainer.classList.add('spinning');

    // Optional: Click to pause/resume
    document.body.addEventListener('click', () => {
        flowerContainer.classList.toggle('spinning');
    });
});
