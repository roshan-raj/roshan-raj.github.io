// Edit this list to add, remove or reorder projects on the site.
//
// Every project needs: title, problem (one line), technologies, githubUrl.
//
// featured: true gives a project the full-width card at the top. Those also use:
//   learned       one line on what you took away from it
//   diagram       a short list of steps, drawn as a one-row flow under the screenshot
//   image         path to a screenshot (about 1600 px wide); '' shows a placeholder
//   imageSrcset   optional srcset for the screenshot, e.g. an 800 px copy for 1x screens
//   stack         the one-line tech list on the card, at most 5 items
//                 (without it, the first 5 technologies are shown)
//   writeupUrl    optional link to an article about it ("How I built it")
//   liveUrl       optional link to the running app
//
// Projects without featured: true are listed under "Earlier work", one row each
// with year: the year it was built.
//
// The skills graph (data/graph.js) reads title and technologies from here too.
window.PROJECTS = [
    {
        "title": "LatentFader",
        "featured": true,
        "problem": "Changing how a language model sounds usually means rewriting the prompt or retraining it. LatentFader does it with three faders, for concise, funny and technical, that push the model's internal state along a direction found from paired prompts, and a map that shows where each mix lands.",
        // TODO(roshan): a draft from the README's findings; put it in your own words
        "learned": "A style is a direction you can find with plain averages: the gap between two sets of internal states at one layer was enough to steer the model, until about three-quarters of the way up, where answers fall apart.",
        "diagram": ["Paired prompts", "Mean difference", "h + α·v", "Steered answer"],
        "image": "assets/latentfader-screenshot.webp",
        "imageSrcset": "assets/latentfader-screenshot-800.webp 800w, assets/latentfader-screenshot.webp 1600w",
        "stack": ["Python", "Qwen2.5-3B", "RunPod", "React", "SST"],
        "technologies": [
            "Python",
            "TypeScript",
            "Qwen2.5-3B",
            "RunPod",
            "Lambda",
            "DynamoDB",
            "S3",
            "React",
            "SST"
        ],
        "githubUrl": "https://github.com/roshan-raj/LatentFader",
        "liveUrl": "https://latentfader.roshansidequest.com/"
    },
    {
        "title": "SquadFit",
        "featured": true,
        "problem": "Fitness trackers are built for one person, but habits stick better with friends. SquadFit gives a friend group shared workouts, meal logs, streaks and a leaderboard.",
        "learned": "Adding an MCP server taught me to treat an AI assistant as one more API client: same auth, same validation, no special trust.",
        "diagram": ["Web app or AI assistant", "Cognito", "Lambda", "DynamoDB"],
        // TODO(roshan): add assets/squadfit-screenshot.webp, 1600 px wide (spec P2-1), plus an
        // 800 px copy for imageSrcset, so no screen downloads more than twice what it shows
        "image": "",
        "imageSrcset": "",
        "stack": ["TypeScript", "Next.js", "AWS CDK", "DynamoDB", "MCP"],
        "technologies": [
            "TypeScript",
            "Next.js",
            "AWS CDK",
            "Lambda",
            "DynamoDB",
            "Cognito",
            "MCP"
        ],
        "githubUrl": "https://github.com/TacticalHacker/calci",
        "liveUrl": "https://squadfit.roshansidequest.com/",
        "writeupUrl": "https://dev.to/roshanraj/i-built-a-gym-tracker-for-my-friends-then-gave-it-an-ai-coach-via-mcp-i6b"
    },
    // TODO(roshan): the year each earlier project was built (spec P2-1); null shows a placeholder
    {
        "title": "Social Media Tourism",
        "year": null,
        "problem": "An aviation company was cold-calling customers. This predicts which social-network users are likely to buy a ticket, so ads go only to them.",
        "technologies": [
            "Python",
            "pandas",
            "Jupyter",
            "EDA",
            "Predictive Modelling"
        ],
        "githubUrl": "https://github.com/roshan-raj/social-media-tourism"
    },
    {
        "title": "Blockchain Visualization",
        "year": null,
        "problem": "Proof-of-work is hard to picture from text alone. This computer-graphics project animates how a block is mined and added to the chain.",
        "technologies": [
            "C++",
            "Computer Graphics",
            "Blockchain"
        ],
        "githubUrl": "https://github.com/roshan-raj/Computer-Graphic-Project-on-working-of-Blockchain"
    },
    {
        "title": "NodeJS Blockchain",
        "year": null,
        "problem": "A small blockchain with proof-of-work, written to understand the fundamentals by building them.",
        "technologies": [
            "JavaScript",
            "Node.js",
            "Blockchain"
        ],
        "githubUrl": "https://github.com/roshan-raj/NodeJS-BlockChain"
    },
    {
        "title": "Shop Management System",
        "year": null,
        "problem": "Lets shopkeepers list products and customers buy them, with home delivery or in-store pickup.",
        "technologies": [
            "Full Stack",
            "SQL",
            "E-commerce"
        ],
        "githubUrl": "https://github.com/roshan-raj/Shop-Management-System"
    }
];
