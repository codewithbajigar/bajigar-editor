import "./about-contact.css";

const CONTACT_LINKS = [
  ["Instagram", "https://www.instagram.com/_code_with_bajigar_/?hl=en"],
  ["LinkedIn", "https://www.linkedin.com/in/manoranjan-kumar-99713643b/"],
  ["GitHub", "https://github.com/codewithbajigar"],
  ["LeetCode", "https://leetcode.com/u/code_with_bajigar/"],
];

export function setupAboutContact() {
  const shell = document.querySelector(".app-shell");
  const studio = document.querySelector("#studio");
  const tools = document.querySelector(".topbar-tools");
  const navigation = document.createElement("details");
  navigation.className = "about-contact-nav";
  navigation.innerHTML = `
    <summary>Admin <span aria-hidden="true">⌄</span></summary>
    <div class="about-contact-menu">
      <button type="button" data-about-page="about">About Me</button>
      <button type="button" data-about-page="contact">Contact</button>
    </div>
  `;
  tools.prepend(navigation);

  const page = document.createElement("section");
  page.className = "about-contact-page";
  page.hidden = true;
  page.setAttribute("aria-live", "polite");
  page.innerHTML = `
    <header class="about-contact-heading">
      <div>
        <span class="about-contact-eyebrow" data-page-kicker>A LITTLE ABOUT ME</span>
        <h1 data-page-title>About Me</h1>
        <p data-page-description>Curious by nature. Building my future with code.</p>
      </div>
      <span class="about-contact-banner-mark" aria-hidden="true">B</span>
    </header>
    <section class="about-contact-view" data-page-view="about">
      <div class="about-contact-hero">
        <figure class="about-contact-photo">
          <img src="/manoranjan-kumar.jpg" alt="Manoranjan Kumar standing outdoors">
          <figcaption><span>Manoranjan Kumar</span><small>BCA Student · Developer</small></figcaption>
        </figure>
        <div class="about-contact-intro">
          <span class="about-contact-eyebrow">HELLO, I'M</span>
          <h2>Manoranjan Kumar</h2>
          <h3>Aspiring Java Full Stack Developer and Web Developer</h3>
          <p>I want to become a skilled Full Stack Developer by improving my programming knowledge, problem-solving abilities, and practical development skills.</p>
          <button class="about-contact-action" type="button" data-open-contact>Let's connect <span aria-hidden="true">↗</span></button>
        </div>
      </div>
      <div class="about-contact-cards">
        <article><span>EDUCATION</span><h3>Bachelor of Computer Applications (BCA)</h3><p>Session 2025–2028</p></article>
        <article><span>CAREER GOAL</span><h3>Growing into a full stack developer</h3><p>Building programming, problem-solving, and practical development skills.</p></article>
        <article><span>TECHNICAL SKILLS</span><p>Java · C · C++ · HTML · CSS · JavaScript</p></article>
        <article><span>CURRENTLY LEARNING</span><p>React.js · SQL · Spring Boot</p></article>
        <article><span>INTERESTS</span><p>Web development · Software development · Problem solving · Building real-world projects</p></article>
      </div>
    </section>
    <section class="about-contact-view" data-page-view="contact" hidden>
      <div class="about-contact-card">
        <span class="about-contact-eyebrow">GET IN TOUCH</span>
        <h2>Contact</h2>
        <p>Find me on these platforms.</p>
        <div class="about-contact-links">
          ${CONTACT_LINKS.map(([label, url]) => `<a href="${url}" target="_blank" rel="noopener noreferrer">${label}<span aria-hidden="true">↗</span></a>`).join("")}
        </div>
      </div>
    </section>
  `;
  shell.append(page);

  function showPage(name) {
    const isAbout = name === "about";
    studio.hidden = true;
    page.hidden = false;
    navigation.open = false;
    page.querySelectorAll("[data-page-view]").forEach((view) => {
      view.hidden = view.dataset.pageView !== name;
    });
    page.querySelector("[data-page-title]").textContent = isAbout ? "About Me" : "Contact";
    page.querySelector("[data-page-kicker]").textContent = isAbout ? "A LITTLE ABOUT ME" : "GET IN TOUCH";
    page.querySelector("[data-page-description]").textContent = isAbout
      ? "Curious by nature. Building my future with code."
      : "Find me on these platforms.";
    page.classList.toggle("is-contact", !isAbout);
    page.querySelectorAll("[data-about-page]").forEach((button) => {
      button.classList.toggle("is-active", button.dataset.aboutPage === name);
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  navigation.querySelectorAll("[data-about-page]").forEach((button) => {
    button.addEventListener("click", () => showPage(button.dataset.aboutPage));
  });
  page.querySelector("[data-open-contact]").addEventListener("click", () => showPage("contact"));
  document.addEventListener("click", (event) => {
    if (!navigation.contains(event.target)) navigation.open = false;
  });

  return {
    close() {
      page.hidden = true;
      studio.hidden = false;
    },
  };
}
