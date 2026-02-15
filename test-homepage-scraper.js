// Direct test of homepage scraper
const { scrapeHomepage } = require('./homepageScraper');

async function test() {
    try {
        console.log('Testing homepage scraper directly...\n');
        const result = await scrapeHomepage();
        
        console.log(`Total matches: ${result.totalMatches}`);
        console.log(`\nFirst 5 matches:`);
        
        result.data.slice(0, 5).forEach((match, i) => {
            console.log(`\n${i + 1}. ${match.title}`);
            console.log(`   Room ID: ${match.roomId}`);
            console.log(`   Room URL: ${match.roomUrl}`);
        });
        
    } catch (error) {
        console.error('Error:', error.message);
        console.error(error.stack);
    }
}

test();
