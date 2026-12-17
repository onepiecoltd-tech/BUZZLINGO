package com.buzzlingo.widget;
import org.junit.Test;
import java.util.Locale;
import static org.junit.Assert.*;

public final class BookmarkContractTest {
    @Test public void exactCatalogueRanges() {
        int[] counts={500,772,973,1000,1071,1140,5636};
        int total=0;
        for(int level=1;level<=counts.length;level++){
            for(int n=1;n<=counts[level-1];n++){
                assertTrue(Bookmarks.validId(String.format(Locale.ROOT,"L%d-%04d",level,n)));
                total++;
            }
            assertFalse(Bookmarks.validId(String.format(Locale.ROOT,"L%d-%04d",level,counts[level-1]+1)));
        }
        assertEquals(11092,total);
        assertFalse(Bookmarks.validId("L1-0000"));assertFalse(Bookmarks.validId("L8-0001"));assertFalse(Bookmarks.validId(null));
    }
    @Test public void newerAndRemovalWins() {
        assertTrue(Bookmarks.newer(101,true,100,false));
        assertFalse(Bookmarks.newer(99,true,100,false));
        assertTrue(Bookmarks.newer(100,false,100,true));
        assertFalse(Bookmarks.newer(100,true,100,false));
        assertFalse(Bookmarks.newer(100,false,100,false));
    }
}
