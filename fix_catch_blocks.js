const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const apiDir = path.join(__dirname, 'src/app/api');
const files = execSync('dir /s /b route.ts', { cwd: apiDir }).toString().trim().split('\r\n');

files.forEach(f => {
  let content = fs.readFileSync(f, 'utf8');
  
  // We want to replace all catch blocks that return NextResponse.json
  // A simple regex might not work for nested brackets, but we can do a naive replacement
  // by finding '} catch (' and replacing up to the end of the block.
  // Actually, a better way is to use a regex that matches `catch (.*?) \{[\s\S]*?\n  \}`
  // assuming the catch block ends with `  }` (2 spaces indentation).
  
  // Let's use a custom function to parse the catch block
  let index = 0;
  let newContent = content;
  
  while (true) {
    const catchIndex = newContent.indexOf('} catch (', index);
    if (catchIndex === -1) break;
    
    // Find the opening brace of catch
    const openBrace = newContent.indexOf('{', catchIndex);
    if (openBrace === -1) {
      index = catchIndex + 1;
      continue;
    }
    
    // Find the matching closing brace
    let braceCount = 1;
    let closeBrace = -1;
    for (let i = openBrace + 1; i < newContent.length; i++) {
      if (newContent[i] === '{') braceCount++;
      if (newContent[i] === '}') braceCount--;
      if (braceCount === 0) {
        closeBrace = i;
        break;
      }
    }
    
    if (closeBrace !== -1) {
      const originalCatch = newContent.substring(catchIndex, closeBrace + 1);
      
      const newCatch = `} catch (error: any) {
    console.error(error);
    return NextResponse.json({
      error: error.message || "Internal server error",
      stack: process.env.NODE_ENV === "development" ? error.stack : undefined
    }, { status: 500 });
  }`;
      
      newContent = newContent.substring(0, catchIndex) + newCatch + newContent.substring(closeBrace + 1);
      index = catchIndex + newCatch.length;
    } else {
      index = catchIndex + 1;
    }
  }
  
  if (content !== newContent) {
    fs.writeFileSync(f, newContent, 'utf8');
    console.log("Updated", f);
  }
});
