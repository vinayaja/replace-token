import { getInput, setFailed } from "@actions/core";
import { context, getOctokit } from "@actions/github";
import { readdirSync, readFileSync, statSync, writeFileSync } from "fs";

export async function run() {
    const token = getInput("gh-token");
    const environmentName = getInput("Environment-Name")
    const orgName = getInput("Org-Name")
    const filesPath = getInput("Filespath");
    const fileName = getInput("Filename");
    const tokenPrefix = getInput("tokenprefix") || "#{";
    const tokenSuffix = getInput("tokensuffix") || "}#";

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

    const octoKit = getOctokit(token);

    try{  
        
        interface variable {
            name: string;
            value: string;
          }
        let variables: variable[] = []

        const repoId = (await octoKit.rest.repos.get({
            owner: context.repo.owner,
            repo: context.repo.repo,
            headers: {
            'X-GitHub-Api-Version': '2022-11-28'
                }
            })).data.id
        
        // Get Repository Variables
        var pageNumber:number = 1;
        let repoVariablesPage;
        do{
            repoVariablesPage = await octoKit.rest.actions.listRepoVariables({
                owner: context.repo.owner,
                repo: context.repo.repo,
                page: pageNumber,
                per_page: 30,
                headers: {
                    'X-GitHub-Api-Version': '2022-11-28'
                    }
                })
            repoVariablesPage.data.variables.forEach((variable: { name: string; value: string }) =>{
                const variableName = variable.name;
                const variableValue = variable.value;            
                variables.push({ name: variableName, value: variableValue }); 
            });
            pageNumber++;
        }while(repoVariablesPage.data.variables.length === 30)
        
        // Get Environment Variables
        if(environmentName != "")
        {
            var pageNumber:number = 1;
            let envVariablesPage;
            do{
                envVariablesPage = await octoKit.rest.actions.listEnvironmentVariables({
                    owner: context.repo.owner,
                    repo: context.repo.repo,
                    environment_name: environmentName,
                    page: pageNumber,
                    per_page: 30,
                    headers: {
                        'X-GitHub-Api-Version': '2022-11-28'
                        }
                    })
                    envVariablesPage.data.variables.forEach((variable: { name: string; value: string }) =>{
                    const variableName = variable.name;
                    const variableValue = variable.value;            
                    variables.push({ name: variableName, value: variableValue }); 
                });
                pageNumber++;
            }while(envVariablesPage.data.variables.length === 30)
        }

        // Get Org Variables
        if(orgName != "")
        {
            var pageNumber:number = 1;
            let orgVariablesPage;
            do{
                orgVariablesPage = await octoKit.rest.actions.listOrgVariables({
                    org: orgName,
                    page: pageNumber,
                    per_page: 30,
                    headers: {
                        'X-GitHub-Api-Version': '2022-11-28'
                        }
                    })
                    orgVariablesPage.data.variables.forEach((variable: { name: string; value: string }) =>{
                const variableName = variable.name;
                const variableValue = variable.value;            
                variables.push({ name: variableName, value: variableValue }); 
                });
                pageNumber++;
            }while(orgVariablesPage.data.variables.length === 30)
        }
        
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
                if (rawContent.includes(matchValue)) {
                    rawContent = rawContent.replace(new RegExp(escapeRegExp(matchValue), 'g'), () => value ?? "");
                    console.log(`${key} value updated in ${tokenizedFile}`);
                    count++;
                }
            }
        
            // Loop through additional variables
            for (const variable of variables) {
                const matchValue = `${tokenPrefix}${variable.name}${tokenSuffix}`;
                if (rawContent.includes(matchValue)) {
                    rawContent = rawContent.replace(new RegExp(escapeRegExp(matchValue), 'g'), () => variable.value);
                    console.log(`${variable.name} value updated in ${tokenizedFile}`);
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