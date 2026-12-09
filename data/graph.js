// Data for the "How it all connects" graph in the About section.
//
// Projects are NOT listed here: they come from data/projects.js. Any entry in a
// project's "technologies" that matches a skill name below becomes a link, so a
// new project shows up in the graph on its own.
//
// Links: skills link to the roles and projects that use them; concepts link to
// the roles and projects where they were applied. Skills never link to concepts,
// which keeps crossing lines down. The graph must stay one connected piece:
// js/graph.js logs an error if anything floats on its own.
//
// The same content is written out as a nested list in index.html (#skills-graph-list)
// for screen readers and for visitors without JavaScript. Keep the two in step.
window.SKILL_GRAPH = {
    // Every skill that can appear as a dot. Names must match projects.js exactly.
    // TODO(roshan): confirm the pruning (spec P1-1). Dropped as one-link skills: EC2, C++, pandas, Next.js.
    // SQL stays: it is the only link of Shop Management System.
    skills: [
        'TypeScript', 'Node.js', 'JavaScript', 'Python', 'SQL',
        'Lambda', 'EventBridge', 'SQS', 'DynamoDB', 'S3', 'Athena', 'Cognito',
        'AWS CDK', 'SST',
        'Neo4j', 'MongoDB',
        'Effect-TS', 'MCP', 'Blockchain'
    ],

    // Ways of building, each linked to the roles and projects where they were applied
    concepts: {
        'Serverless': ['Technical Engineer', 'Software Engineer', 'SquadFit', 'LatentFader'],
        'Event-driven': ['Technical Engineer', 'SquadFit'],
        'Graph modelling': ['Technical Engineer'],
        'Infrastructure as code': ['Technical Engineer', 'SquadFit', 'LatentFader']
    },

    // Jobs, each linked to the skills used there. The graph reads left (side: 'left')
    // to right (side: 'right'), so the career runs from the first job to the current one.
    // current: true marks the role the graph opens on.
    roles: {
        'Software Engineer': {
            period: '2019 – 2023',
            side: 'left',
            // TODO(roshan): Python links here so the Social Media Tourism project joins the graph
            // (spec P1-1 {{CHOICE}}); the alternative is a "Data science, UT Austin PGP" project node.
            skills: ['Node.js', 'JavaScript', 'MongoDB', 'Lambda', 'S3', 'Athena', 'Python']
        },
        // TODO(roshan): this key is the job title (spec P0-2), also used in concepts above
        'Technical Engineer': {
            period: '2023 – now',
            side: 'right',
            current: true,
            skills: ['TypeScript', 'Node.js', 'AWS CDK', 'SST', 'EventBridge', 'SQS', 'Lambda', 'Neo4j', 'SQL', 'Effect-TS']
        }
    },

    // Per-project tweaks, keyed by the project's title in projects.js
    projects: {
        // Links to add when a project's tags don't name the skill directly
        // e.g. { 'Some Project': ['SQL'] }
        extraSkills: {},
        // Projects to leave out of the graph, e.g. ['Some Project']
        exclude: []
    }
};
