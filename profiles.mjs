export const profiles = Object.freeze({
    Facebook: "https://www.facebook.com/share/151kPFra9Pw/",
    Instagram: "https://www.instagram.com/prakas_de99/",
    X: "https://x.com/DehuriPrak86159",
    LinkedIn: "https://www.linkedin.com/in/prakash-dehuri-6517a03a9/",
    GitHub: "https://github.com/prakash-dehuri"
});

export function requestedProfile(query) {
    const match = /^open (?:my )?([a-z]+)(?: account)?$/i.exec(query);
    return match && Object.keys(profiles).find(name => name.toLowerCase() === match[1].toLowerCase());
}
