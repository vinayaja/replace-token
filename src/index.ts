import { getInput, setFailed } from "@actions/core";
import { readdirSync, readFileSync, statSync, writeFileSync } from "fs";

export async function run() {
    const filesPath = getInput("Filespath");
    const fileName = getInput("Filename");
    const tokenPrefix = getInput("tokenprefix") || "#{";
    const tokenSuffix = getInput("tokensuffix") || "}#";
    const caseSensitive = getInput("casesensitive").toLowerCase() !== "false";

    let files_:string[] = [];

    function escapeRegExp(value: string) {
        return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }

    function getFiles (dir:string){ 
        var files = readdirSync(dir);
    
        for (var i in files)
        {
            var name = dir + '/' + files[i];
            if (statSync(name).isDirectory()){
                getFiles(name);
            } 
            else if(name.endsWith(fileName))
            {
                files_.push(name);
            }
        }
        return files_;
    }

    try{  
        const variablesJson = process.env.VARS_JSON ?? "{}";
        const variables = JSON.parse(variablesJson) as Record<string, unknown>;
        
        let count:number = 0;
        const tokenizedFiles = getFiles(filesPath)
        console.log(`\nFound below files at ${filesPath}`)
        console.log(tokenizedFiles)
        
        const envVariables = process.env;

        for (const tokenizedFile of tokenizedFiles) {
            console.log(`\nChecking and replacing tokens in ${tokenizedFile}`);
            count = 0;
            
            let rawContent = readFileSync(`${tokenizedFile}`, 'utf-8');
            // Loop through each environment variable
            for (const [key, value] of Object.entries(envVariables)) {
                const matchValue = `${tokenPrefix}${key}${tokenSuffix}`;
                const matchPattern = caseSensitive ? matchValue : matchValue.toLowerCase();
                const contentToSearch = caseSensitive ? rawContent : rawContent.toLowerCase();
                if (contentToSearch.includes(matchPattern)) {
                    const flags = caseSensitive ? "g" : "gi";
                    rawContent = rawContent.replace(new RegExp(escapeRegExp(matchValue), flags), () => value ?? "");
                    console.log(`${key} value updated in ${tokenizedFile}`);
                    count++;
                }
            }
        
            // Loop through variables provided by the GitHub vars context
            for (const [name, value] of Object.entries(variables)) {
                const matchValue = `${tokenPrefix}${name}${tokenSuffix}`;
                const matchPattern = caseSensitive ? matchValue : matchValue.toLowerCase();
                const contentToSearch = caseSensitive ? rawContent : rawContent.toLowerCase();
                if (contentToSearch.includes(matchPattern)) {
                    const flags = caseSensitive ? "g" : "gi";
                    rawContent = rawContent.replace(new RegExp(escapeRegExp(matchValue), flags), () => String(value ?? ""));
                    console.log(`${name} value updated in ${tokenizedFile}`);
                    count++;
                }
            }
        
            // Check if any tokens were replaced
            if (count > 0) {
                writeFileSync(`${tokenizedFile}`, rawContent);
        
                if (rawContent.includes(tokenPrefix)) {
                    console.warn(`New token found in ${tokenizedFile}, Update below variables, else functionality will fail`);
                    break;
                }
            } else {
                console.log(`No tokens found in ${tokenizedFile}`);
            }
            console.log("\n#################################################################");
        }

    }   catch(error){
        setFailed((error as Error)?.message ?? "Unknown error");
    }
    
}

if(!process.env.JEST_WORKER_ID){
    run();
}