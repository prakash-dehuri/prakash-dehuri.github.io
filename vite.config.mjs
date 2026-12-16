import { defineConfig } from "vite";

export default defineConfig({
    build: {
        rolldownOptions: {
            output: {
                codeSplitting: {
                    groups: [
                        // Cache animation code independently of portfolio edits.
                        { name: "gsap", test: /[\\/]node_modules[\\/]gsap[\\/]/ },
                        // Keep Three's math and scene graph separate from WebGL.
                        { name: "three-core", test: /[\\/]three[\\/]build[\\/]three\.core\.js$/ }
                    ]
                }
            }
        }
    }
});
