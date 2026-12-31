# Shared by apply.sh and glass.sh.
# Written directly because the running shell does not know a new extension until the next login.
list_add() { # key, extension
  local now; now=$(gsettings get org.gnome.shell "$1")
  case $now in
    *"'$2'"*) ;;
    '@as []') gsettings set org.gnome.shell "$1" "['$2']" ;;
    *) gsettings set org.gnome.shell "$1" "${now%]}, '$2']" ;;
  esac
}
