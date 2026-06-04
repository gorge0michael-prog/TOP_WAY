const scrollToContact = document.querySelector('.btn-primary[href="#contact"]');
if (scrollToContact) {
  scrollToContact.addEventListener('click', event => {
    event.preventDefault();
    const target = document.querySelector('#contact');
    if (target) {
      target.scrollIntoView({ behavior: 'smooth' });
    }
  });
}
