# vhs tape — regenerate the animated terminal GIF deterministically.
# Requires charmbracelet/vhs (https://github.com/charmbracelet/vhs).
#   vhs docs/assets/demo/verify.tape      # writes docs/assets/demos/verify.gif
#
# The commands below mirror docs/assets/demo/record-demo.sh, which builds the
# throwaway project and runs the REAL CLI. Run record-demo.sh once first in the
# recording shell so $DEMO points at the prepared project, or inline its setup.
# No outcome here is simulated: vhs captures whatever the CLI actually prints.

Output docs/assets/demos/verify.gif
Set FontSize 18
Set Width 1200
Set Height 640
Set Theme "Catppuccin Mocha"
Set Padding 20

Type "agent-verify run --baseline HEAD --trust-commands   # agent said 'done'"
Enter
Sleep 2s
Type "# FAIL: the real test still fails. fix the code, not the test."
Enter
Sleep 2s
Type "agent-verify run --baseline HEAD --trust-commands   # after the fix"
Enter
Sleep 2s
Type "agent-verify run --json > evidence.json             # receipt"
Enter
Sleep 2s
