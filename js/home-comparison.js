const comparisonRange = document.querySelector('.home-comparison-range');

if (comparisonRange) {
  const frame = comparisonRange.closest('.home-comparison-frame');
  comparisonRange.hidden = false;
  comparisonRange.addEventListener('input', () => {
    frame.style.setProperty('--comparison-split', comparisonRange.value + '%');
  });
}
